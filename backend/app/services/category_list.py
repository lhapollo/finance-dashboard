"""The list of categories, and which are fixed costs.

A transaction's category is just its name, so any name works. This module keeps the list
people pick from: the built-in categories, the ones I created, and any other name in the
rule files or on a transaction.

Fixed costs are what I have to pay (rent, subscriptions, bills); variable spending is what I
choose to (dining, shopping). That's set per category: the defaults are below, and a row in
the categories table overrides them. Income categories are neither.
"""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Category, CategoryBucket, Transaction, TransactionSplit
from app.schemas import CategoryOut

BUILT_IN = (
    "dining",
    "shopping",
    "groceries",
    "entertainment",
    "games",
    "transport",
    "subscriptions",
    "rent",
    "home",
    "travel",
    "education",
    "health",
    "fees",
    "taxes",
    "cash",
    "e-transfers",
    "income",
    "rewards",
    "uncategorized",
)
DEFAULT_FIXED = frozenset({"rent", "subscriptions", "home", "fees", "taxes", "education", "health"})
# Charts already use "other" for the categories that share gray.
RESERVED = frozenset({"other"})


def fixed_categories(session: Session) -> set[str]:
    """Names of the categories that are fixed costs."""
    chosen = dict(session.execute(select(Category.name, Category.fixed)).all())
    names = DEFAULT_FIXED | chosen.keys()
    return {name for name in names if chosen.get(name, name in DEFAULT_FIXED)}


def list_categories(session: Session) -> list[CategoryOut]:
    """Every category, alphabetically, with how many transactions (or split parts) use it."""
    from app.services.budget import known_categories  # budget imports this module's users
    from app.services.categories import load_rules
    from app.services.summaries import INCOME_CATEGORIES

    rows = {c.name: c for c in session.scalars(select(Category))}
    try:
        in_rules = {r.category for r in load_rules()}
    except ValueError:  # a typo in a rules file
        in_rules = set()
    counts: dict[str, int] = {}
    for column in (Transaction.category, TransactionSplit.category):
        for name, n in session.execute(select(column, func.count()).group_by(column)):
            counts[name] = counts.get(name, 0) + n
    fixed = fixed_categories(session)

    names = set(BUILT_IN) | rows.keys() | known_categories(session)
    return [
        CategoryOut(
            name=name,
            fixed=name in fixed and name not in INCOME_CATEGORIES,
            income=name in INCOME_CATEGORIES,
            built_in=name in BUILT_IN,
            count=counts.get(name, 0),
            # Only one I created and nothing uses: deleting it can't change any total.
            can_delete=name in rows
            and name not in BUILT_IN
            and name not in in_rules
            and counts.get(name, 0) == 0,
        )
        for name in sorted(names)
    ]


def delete_category(session: Session, name: str) -> None:
    session.execute(CategoryBucket.__table__.delete().where(CategoryBucket.category == name))
    session.delete(session.get(Category, name))
