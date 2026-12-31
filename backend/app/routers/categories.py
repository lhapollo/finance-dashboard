"""Categories: create my own, mark which are fixed costs, delete unused ones I made."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import Category
from app.schemas import CategoryCreate, CategoryOut, CategoryUpdate
from app.services.category_list import RESERVED, delete_category, list_categories

router = APIRouter(prefix="/categories", tags=["categories"])

SessionDep = Annotated[Session, Depends(get_session)]


def _find(session: Session, name: str) -> CategoryOut:
    found = next((c for c in list_categories(session) if c.name == name), None)
    if found is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f'no category "{name}"')
    return found


@router.get("")
def get_categories(session: SessionDep) -> list[CategoryOut]:
    return list_categories(session)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_category(body: CategoryCreate, session: SessionDep) -> CategoryOut:
    if body.name in RESERVED:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f'"{body.name}" is used by the charts')
    if any(c.name == body.name for c in list_categories(session)):
        raise HTTPException(status.HTTP_409_CONFLICT, f'"{body.name}" already exists')
    session.add(Category(name=body.name, fixed=body.fixed))
    session.commit()
    return _find(session, body.name)


@router.patch("/{name}")
def update_category(name: str, body: CategoryUpdate, session: SessionDep) -> CategoryOut:
    if _find(session, name).income:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "income is neither fixed nor variable")
    row = session.get(Category, name)
    if row is None:
        session.add(Category(name=name, fixed=body.fixed))
    else:
        row.fixed = body.fixed
    session.commit()
    return _find(session, name)


@router.delete("/{name}", status_code=status.HTTP_204_NO_CONTENT)
def remove_category(name: str, session: SessionDep) -> None:
    if not _find(session, name).can_delete:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "only a category you created that no transaction or rule uses can be deleted",
        )
    delete_category(session, name)
    session.commit()
