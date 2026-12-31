"""My own categories, and fixed costs vs variable spending."""

from app.models import TransactionSplit


def categories(client):
    return {c["name"]: c for c in client.get("/categories").json()}


def month(client):
    return client.get("/summary/month", params={"month": "2026-10"}).json()


def listed(client, **params):
    october = {"start": "2026-10-01", "end": "2026-11-01"}
    found = client.get("/transactions", params={**october, **params})
    return sorted(t["description"] for t in found.json()["items"])


def test_the_built_in_categories_come_with_fixed_defaults(client):
    found = categories(client)

    assert found["rent"] == {
        "name": "rent",
        "fixed": True,
        "income": False,
        "built_in": True,
        "count": 0,
        "can_delete": False,
    }
    assert found["subscriptions"]["fixed"] is True
    assert found["dining"]["fixed"] is False
    assert (found["income"]["income"], found["income"]["fixed"]) == (True, False)


def test_a_category_on_a_transaction_is_listed_with_its_count(client, card, add):
    add(card, 1, -500, category="pottery")
    add(card, 2, -500, category="pottery")

    assert categories(client)["pottery"]["count"] == 2


def test_create_a_category(client):
    response = client.post("/categories", json={"name": "  Car   Insurance ", "fixed": True})

    assert response.status_code == 201
    assert response.json()["name"] == "car insurance"
    assert categories(client)["car insurance"]["fixed"] is True


def test_a_category_can_only_be_created_once(client):
    assert client.post("/categories", json={"name": "Dining"}).status_code == 409
    client.post("/categories", json={"name": "gym"})
    assert client.post("/categories", json={"name": "GYM"}).status_code == 409


def test_other_is_kept_for_the_charts(client):
    assert client.post("/categories", json={"name": "other"}).status_code == 400


def test_a_new_category_can_be_used_on_a_transaction(client, card, add):
    client.post("/categories", json={"name": "gym", "fixed": True})
    t = add(card, 3, -4500, "GOODLIFE")

    client.patch(f"/transactions/{t.id}", json={"category": "gym"})

    assert categories(client)["gym"]["count"] == 1
    assert month(client)["fixed_cents"] == 4500


def test_mark_a_category_fixed_or_variable(client):
    assert client.patch("/categories/dining", json={"fixed": True}).json()["fixed"] is True
    assert client.patch("/categories/rent", json={"fixed": False}).json()["fixed"] is False
    found = categories(client)
    assert (found["dining"]["fixed"], found["rent"]["fixed"]) == (True, False)


def test_income_is_neither_fixed_nor_variable(client):
    assert client.patch("/categories/income", json={"fixed": True}).status_code == 400


def test_an_unknown_category_is_not_found(client):
    assert client.patch("/categories/nothing", json={"fixed": True}).status_code == 404
    assert client.delete("/categories/nothing").status_code == 404


def test_the_month_splits_spending_into_fixed_and_variable(client, card, chequing, add):
    add(card, 1, -150000, category="rent")
    add(card, 2, -1500, category="subscriptions")
    dinner = add(card, 3, -8000, category="dining")
    add(chequing, 4, 4000, category="e-transfers", reimburses_id=dinner.id)  # half paid back
    add(card, 5, -6000, category="shopping")
    add(chequing, 6, 300000, category="income")
    add(card, 7, -2000, category="health", reimbursable=True)  # work pays it: not spending

    body = month(client)

    assert (body["fixed_cents"], body["variable_cents"]) == (151500, 10000)
    assert body["fixed_cents"] + body["variable_cents"] == body["spent_cents"]


def test_a_split_counts_each_part_where_it_belongs(client, db_session, card, add):
    costco = add(card, 8, -10000, category="groceries")
    db_session.add_all(
        [
            TransactionSplit(transaction_id=costco.id, amount_cents=-7000, category="groceries"),
            TransactionSplit(transaction_id=costco.id, amount_cents=-3000, category="home"),
        ]
    )
    db_session.flush()

    assert (month(client)["fixed_cents"], month(client)["variable_cents"]) == (3000, 7000)


def test_filter_transactions_by_fixed_or_variable(client, card, chequing, savings, add):
    add(card, 1, -150000, "RENT", category="rent")
    dinner = add(card, 3, -8000, "DINNER", category="dining")
    add(chequing, 4, 4000, "PAYBACK", category="e-transfers", reimburses_id=dinner.id)
    add(chequing, 6, 300000, "PAY", category="income")
    add(chequing, 9, -50000, "TO SAVINGS", is_transfer=True)

    assert listed(client, kind="fixed") == ["Rent"]
    assert listed(client, kind="variable") == ["Dinner", "Payback"]


def test_changing_a_category_moves_its_spending(client, card, add):
    add(card, 1, -6000, category="shopping")
    client.patch("/categories/shopping", json={"fixed": True})

    assert (month(client)["fixed_cents"], month(client)["variable_cents"]) == (6000, 0)


def test_delete_only_an_unused_category_i_made(client, card, add):
    client.post("/categories", json={"name": "typo"})
    client.post("/categories", json={"name": "pottery"})
    add(card, 1, -500, category="pottery")

    assert categories(client)["typo"]["can_delete"] is True
    assert client.delete("/categories/typo").status_code == 204
    assert "typo" not in categories(client)
    assert client.delete("/categories/pottery").status_code == 409
    assert client.delete("/categories/dining").status_code == 409
