"""Independent reference for the fixed August-October 2026 simulation."""
import csv
import json
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "datasets"


def read(path, key):
    with (ROOT / path).open(encoding="utf-8-sig", newline="") as source:
        rows = list(csv.DictReader(source))
    ids = {r[key] for r in rows}
    if not rows or len(ids) != len(rows) or not all(ids):
        raise ValueError(f"{path}: ID kosong atau ganda")
    return rows


def positive(row, key):
    value = row[key]
    if not value.isdecimal() or int(value) <= 0:
        raise ValueError(f"{key}: {value!r}")
    return int(value)


def load():
    menu = read("reference/referensi_menu.csv", "nama_menu")
    prices = {r["nama_menu"]: positive(r, "harga") for r in menu}
    details = read("processed/penjualan_sintetis_clean.csv", "id_detail")
    costs = read("processed/pengeluaran_sintetis_clean.csv", "no")
    receipts, sums, items = {}, Counter(), []
    for r in details + costs:
        day = date.fromisoformat(r["tanggal"])
        if r["sumber_data"] != "sintetis" or not date(2026, 8, 1) <= day <= date(2026, 10, 31):
            raise ValueError(f"Periksa sumber dan tanggal {day}")
    for r in details:
        key, name = r["id_transaksi"], r["jenis_makanan"]
        qty, price = positive(r, "jumlah"), positive(r, "harga_satuan")
        receipt = (r["tanggal"], positive(r, "total_transaksi"))
        if not key or receipts.setdefault(key, receipt) != receipt:
            raise ValueError(f"Nota tidak konsisten: {key}")
        if price != prices[name] or qty * price != positive(r, "subtotal"):
            raise ValueError(f"Harga atau subtotal tidak cocok: {r['id_detail']}")
        sums[key] += qty * price
        items.append(dict(id=r["id_detail"], tanggal=r["tanggal"], transaksiId=key, namaItem=name,
                          jumlah=qty, totalHarga=qty * price, tipe="pemasukan"))
    for key, (_, total) in receipts.items():
        if sums[key] != total:
            raise ValueError(f"Total nota tidak cocok: {key}")
    for r in costs:
        items.append(dict(tanggal=r["tanggal"], id=r["no"], transaksiId=r["no"],
                          namaItem=r["keterangan"], jumlah=1,
                          totalHarga=positive(r, "total"), tipe="pengeluaran"))
    return receipts, items


def expected(start, end, receipts, items):
    days = (date.fromisoformat(end) - date.fromisoformat(start)).days + 1
    income, expense, counts, units, revenue = (Counter() for _ in range(5))
    for day, total in receipts.values():
        if start <= day <= end:
            income[day] += total
            counts[day] += 1
    for r in items:
        day = r["tanggal"]
        if start <= day <= end:
            if r["tipe"] == "pengeluaran":
                expense[day] += r["totalHarga"]
            else:
                units[r["namaItem"]] += r["jumlah"]
                revenue[r["namaItem"]] += r["totalHarga"]
    top = sorted(units, key=lambda name: (-units[name], -revenue[name], name))[:5]
    a, b, n = income.total(), expense.total(), counts.total()
    peak = max(counts.values(), default=0)
    points = {}
    for i in range(days):
        day = (date.fromisoformat(start) + timedelta(days=i)).isoformat()
        point = points.setdefault(day[:7] if days > 62 else day, [0, 0])
        point[0] += income[day]
        point[1] += expense[day]
    return dict(start=start, end=end, points=points, kind="area" if 15 <= days <= 62 else "bar",
                balance=dict(pemasukan=a, pengeluaran=b, selisih=a-b),
                highlights=dict(totalNota=n, averageOrderValue=(2*a+n)//(2*n) if n else 0,
                                maxDailyNota=peak, busiestDates=sorted(d for d in counts if counts[d] == peak)),
                top=[dict(name=k, sold=units[k], revenue=revenue[k]) for k in top])


if __name__ == "__main__":
    receipts, items = load()
    first = date(2026, 8, 1)
    dates = [(first + timedelta(days=i)).isoformat() for i in range(92)]
    ranges = [(d, d) for d in dates]
    ranges += [(dates[0], dates[i-1]) for i in (2, 7, 14, 15, 30, 31, 62, 63, 92)]
    ranges += [(dates[31], dates[60]), (dates[61], dates[91]), (dates[30], dates[31]),
               ("2024-08-01", dates[-1]), ("2026-07-31", "2026-07-31")]
    print(json.dumps(dict(items=items, cases=[expected(a, b, receipts, items) for a, b in ranges])))
