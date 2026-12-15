from app.backend_client import get_menus


def normalize_name(name):
    return " ".join(name.casefold().split())


def match_income_items(items, menu_provider=None):
    if menu_provider is None:
        menu_provider = get_menus

    matched_items = []
    unmatched_items = []

    for item in items:
        name = item["namaMenu"]
        quantity = item["quantity"]

        result = menu_provider(search=name)

        matches = [
            menu
            for menu in result["menus"]
            if normalize_name(menu["name"])
            == normalize_name(name)
        ]

        if len(matches) != 1:
            unmatched_items.append(name)
            continue

        menu = matches[0]

        matched_items.append({
            "menuId": menu["id"],
            "quantity": quantity,
        })

    if unmatched_items:
        return {
            "status": "needs_clarification",
            "reply": (
                "Menu berikut belum dapat dicocokkan "
                "dengan daftar menu resmi: "
                + ", ".join(unmatched_items)
                + ". Mohon periksa nama menu."
            ),
        }

    return {
        "status": "matched",
        "items": matched_items,
    }
