"""Comprehensive validation for all Agentris Data Science datasets and local ML artifacts.

Run from repository root:
  apps/ai-service/.venv/Scripts/python.exe data-science/tests/validate_all_data.py
  apps/ai-service/.venv/Scripts/python.exe data-science/tests/validate_all_data.py --json
"""
from __future__ import annotations

import csv
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DS_ROOT = REPO_ROOT / "data-science"
DATASETS_DIR = DS_ROOT / "datasets"
REPORTS_DIR = DS_ROOT / "reports"
AI_SERVICE_DIR = REPO_ROOT / "apps" / "ai-service"

OOC_BOUNDARY_IDS = [
    "SYN-LK-175", "SYN-LK-176", "SYN-LK-177", "SYN-LK-178", "SYN-LK-179",
    "SYN-LK-186", "SYN-LK-187", "SYN-LK-188", "SYN-LK-189", "SYN-LK-190",
]


def read_csv_rows(path: Path) -> tuple[list[str], list[dict[str, str]]]:
    with path.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        headers = list(reader.fieldnames or [])
        rows = list(reader)
    return headers, rows


def basic_normalize(text: str) -> str:
    s = unicodedata.normalize("NFKC", text).casefold()
    return re.sub(r"\s+", " ", s).strip()


def record_check(checks: list[dict], group: str, name: str, passed: bool, detail: str) -> None:
    checks.append({
        "group": group,
        "name": name,
        "status": "PASS" if passed else "FAIL",
        "passed": bool(passed),
        "detail": detail,
    })


def validate_menu_reference(checks: list[dict]) -> tuple[dict[str, int], dict]:
    path = DATASETS_DIR / "reference" / "referensi_menu.csv"
    headers, rows = read_csv_rows(path)
    expected_headers = ["id_menu", "kategori", "nama_menu", "harga"]
    record_check(
        checks, "referensi_menu", "Header dan jumlah baris referensi menu",
        headers == expected_headers and len(rows) == 23,
        f"header={headers}, rows={len(rows)}",
    )
    ids = [r["id_menu"].strip() for r in rows]
    names = [r["nama_menu"].strip() for r in rows]
    prices = {}
    valid_prices = True
    for r in rows:
        raw_p = r["harga"].strip()
        if not raw_p.isdecimal() or int(raw_p) <= 0:
            valid_prices = False
        else:
            prices[r["nama_menu"].strip()] = int(raw_p)
    no_empty = all(all(r[h].strip() != "" for h in expected_headers) for r in rows)
    record_check(
        checks, "referensi_menu", "ID dan nama menu unik, tidak kosong, harga bulat positif",
        no_empty and len(set(ids)) == len(rows) and len(set(names)) == len(rows) and valid_prices,
        f"unique_id={len(set(ids))}, unique_name={len(set(names))}, valid_prices={valid_prices}",
    )
    cat_counts = dict(sorted(Counter(r["kategori"].strip() for r in rows).items()))
    return prices, {"total_menu": len(rows), "kategori": cat_counts}


def validate_synthetic_transactions(checks: list[dict], menu_prices: dict[str, int]) -> dict:
    sales_path = DATASETS_DIR / "processed" / "penjualan_sintetis_clean.csv"
    exp_path = DATASETS_DIR / "processed" / "pengeluaran_sintetis_clean.csv"
    sales_raw_path = DATASETS_DIR / "raw" / "transaksi_penjualan_sintetis_raw_gabungan.csv"
    exp_raw_path = DATASETS_DIR / "raw" / "transaksi_pengeluaran_sintetis_raw.csv"
    sales_q_path = DATASETS_DIR / "interim" / "penjualan_sintetis_karantina.csv"
    exp_q_path = DATASETS_DIR / "interim" / "pengeluaran_sintetis_karantina.csv"
    sales_cand_path = DATASETS_DIR / "interim" / "penjualan_sintetis_candidate.csv"
    exp_cand_path = DATASETS_DIR / "interim" / "pengeluaran_sintetis_candidate.csv"
    cleaning_summary_path = REPORTS_DIR / "cleaning_summary.csv"
    val_report_path = REPORTS_DIR / "validation_report.csv"

    s_headers, s_rows = read_csv_rows(sales_path)
    e_headers, e_rows = read_csv_rows(exp_path)
    _, s_raw = read_csv_rows(sales_raw_path)
    _, e_raw = read_csv_rows(exp_raw_path)
    _, s_q = read_csv_rows(sales_q_path)
    _, e_q = read_csv_rows(exp_q_path)
    _, s_cand = read_csv_rows(sales_cand_path)
    _, e_cand = read_csv_rows(exp_cand_path)
    _, clean_sum = read_csv_rows(cleaning_summary_path)
    _, val_rep = read_csv_rows(val_report_path)

    # 1. Non-empty & required columns filled
    s_req = [
        "id_transaksi", "tanggal", "nama_pembeli", "jenis_makanan",
        "jumlah", "harga_satuan", "subtotal", "id_detail", "total_transaksi", "sumber_data",
    ]
    e_req = ["no", "tanggal", "keterangan", "total", "sumber_data"]
    s_filled = bool(s_rows) and s_headers == s_req and all(all(r[c].strip() != "" for c in s_req) for r in s_rows)
    e_filled = bool(e_rows) and e_headers == e_req and all(all(r[c].strip() != "" for c in e_req) for r in e_rows)
    record_check(
        checks, "transaksi_sintetis", "Penjualan & pengeluaran tidak kosong dan kolom wajib terisi",
        s_filled and e_filled,
        f"penjualan={len(s_rows)} baris, pengeluaran={len(e_rows)} baris",
    )

    # 2. Exact duplicates & unique IDs
    s_tuples = [tuple(r[c] for c in s_req) for r in s_rows]
    e_tuples = [tuple(r[c] for c in e_req) for r in e_rows]
    s_ids = [r["id_detail"] for r in s_rows]
    e_ids = [r["no"] for r in e_rows]
    no_dup = (
        len(set(s_tuples)) == len(s_rows)
        and len(set(e_tuples)) == len(e_rows)
        and len(set(s_ids)) == len(s_rows)
        and len(set(e_ids)) == len(e_rows)
    )
    record_check(
        checks, "transaksi_sintetis", "Tidak ada duplikat identik dan seluruh ID baris unik",
        no_dup,
        f"unique_id_detail={len(set(s_ids))}/{len(s_rows)}, unique_no={len(set(e_ids))}/{len(e_rows)}",
    )

    # 3. Date format, period Aug-Oct 2026, and sumber_data label
    dates_ok = True
    period_ok = True
    source_ok = True
    for r in s_rows + e_rows:
        try:
            d = date.fromisoformat(r["tanggal"])
            if not (date(2026, 8, 1) <= d <= date(2026, 10, 31)):
                period_ok = False
        except ValueError:
            dates_ok = False
        if r["sumber_data"] != "sintetis":
            source_ok = False
    record_check(
        checks, "transaksi_sintetis", "Format tanggal ISO valid, periode Agustus-Oktober 2026, label sumber_data valid",
        dates_ok and period_ok and source_ok,
        f"dates_ok={dates_ok}, period_ok={period_ok}, source_ok={source_ok}",
    )

    # 4. Positive integers, menu price match, subtotal, receipt consistency
    ints_ok = True
    menu_ok = True
    price_ok = True
    subtotal_ok = True
    receipt_meta: dict[str, tuple[str, str, int]] = {}
    receipt_consistent = True
    receipt_sums: Counter[str] = Counter()
    monthly_income: Counter[str] = Counter()
    monthly_expense: Counter[str] = Counter()
    daily_receipts: defaultdict[str, set[str]] = defaultdict(set)
    menu_units: Counter[str] = Counter()
    menu_revenue: Counter[str] = Counter()
    oct_menu_units: Counter[str] = Counter()

    for r in s_rows:
        for col in ("jumlah", "harga_satuan", "subtotal", "total_transaksi"):
            if not r[col].isdecimal() or int(r[col]) <= 0:
                ints_ok = False
        qty = int(r["jumlah"])
        price = int(r["harga_satuan"])
        sub = int(r["subtotal"])
        total_tx = int(r["total_transaksi"])
        name = r["jenis_makanan"]
        if name not in menu_prices:
            menu_ok = False
        elif menu_prices[name] != price:
            price_ok = False
        if qty * price != sub:
            subtotal_ok = False
        tx_id = r["id_transaksi"]
        meta = (r["tanggal"], r["nama_pembeli"], total_tx)
        if tx_id in receipt_meta and receipt_meta[tx_id] != meta:
            receipt_consistent = False
        receipt_meta[tx_id] = meta
        receipt_sums[tx_id] += sub
        month = r["tanggal"][:7]
        monthly_income[month] += sub
        daily_receipts[r["tanggal"]].add(tx_id)
        menu_units[name] += qty
        menu_revenue[name] += sub
        if month == "2026-10":
            oct_menu_units[name] += qty

    for r in e_rows:
        if not r["total"].isdecimal() or int(r["total"]) <= 0:
            ints_ok = False
        monthly_expense[r["tanggal"][:7]] += int(r["total"])

    receipt_total_match = all(receipt_sums[tx_id] == meta[2] for tx_id, meta in receipt_meta.items())
    record_check(
        checks, "transaksi_sintetis", "Nominal bulat positif, harga menu sesuai referensi, subtotal dan total nota cocok",
        ints_ok and menu_ok and price_ok and subtotal_ok and receipt_consistent and receipt_total_match,
        (
            f"ints_ok={ints_ok}, menu_ok={menu_ok}, price_ok={price_ok}, "
            f"subtotal_ok={subtotal_ok}, receipt_consistent={receipt_consistent}, "
            f"receipt_total_match={receipt_total_match}, total_nota={len(receipt_meta)}"
        ),
    )

    # 5. Reconciliation against raw, quarantine, candidate, cleaning_summary, validation_report
    cand_match = (s_cand == s_rows) and (e_cand == e_rows)
    s_raw_dup = len(s_raw) - len(s_q) - len(s_rows)
    e_raw_dup = len(e_raw) - len(e_q) - len(e_rows)
    sum_by_name = {r["dataset"]: r for r in clean_sum}
    recon_ok = (
        cand_match
        and len(s_raw) == int(sum_by_name["Penjualan sintetis"]["baris_raw"])
        and s_raw_dup == int(sum_by_name["Penjualan sintetis"]["duplikat_dihapus"])
        and len(s_q) == int(sum_by_name["Penjualan sintetis"]["baris_karantina"])
        and len(s_rows) == int(sum_by_name["Penjualan sintetis"]["baris_clean"])
        and len(receipt_meta) == int(sum_by_name["Penjualan sintetis"]["id_clean"])
        and len(e_raw) == int(sum_by_name["Pengeluaran sintetis"]["baris_raw"])
        and e_raw_dup == int(sum_by_name["Pengeluaran sintetis"]["duplikat_dihapus"])
        and len(e_q) == int(sum_by_name["Pengeluaran sintetis"]["baris_karantina"])
        and len(e_rows) == int(sum_by_name["Pengeluaran sintetis"]["baris_clean"])
    )
    record_check(
        checks, "transaksi_sintetis", "Rekonsiliasi raw -> duplikat + karantina + clean dan kesesuaian kandidat",
        recon_ok,
        (
            f"penjualan: {len(s_raw)} - {s_raw_dup} dup - {len(s_q)} karantina = {len(s_rows)} clean "
            f"({len(receipt_meta)} nota); pengeluaran: {len(e_raw)} - {e_raw_dup} dup - {len(e_q)} karantina = {len(e_rows)} clean"
        ),
    )

    val_rep_all_true = len(val_rep) == 28 and all(r["lulus"] == "True" for r in val_rep)
    record_check(
        checks, "transaksi_sintetis", "Laporan validation_report.csv seluruh 28 pemeriksaan bernilai True",
        val_rep_all_true,
        f"total_checks={len(val_rep)}, passed={sum(r['lulus'] == 'True' for r in val_rep)}",
    )

    total_in = sum(monthly_income.values())
    total_out = sum(monthly_expense.values())
    totals_ok = (total_in == 26_490_000 and total_out == 10_622_000 and (total_in - total_out) == 15_868_000)
    record_check(
        checks, "transaksi_sintetis", "Total pemasukan, pengeluaran, dan selisih cocok dengan referensi DS & kontrak dasbor",
        totals_ok,
        f"pemasukan=Rp{total_in:,}, pengeluaran=Rp{total_out:,}, selisih=Rp{total_in - total_out:,}",
    )

    max_daily = max(len(v) for v in daily_receipts.values())
    busiest = sorted(d for d, v in daily_receipts.items() if len(v) == max_daily)
    top5 = sorted(menu_units, key=lambda n: (-menu_units[n], -menu_revenue[n], n))[:5]
    top_oct = sorted(oct_menu_units, key=lambda n: (-oct_menu_units[n], n))[0]

    return {
        "penjualan_baris": len(s_rows),
        "penjualan_nota": len(receipt_meta),
        "pengeluaran_baris": len(e_rows),
        "bulanan": {
            m: {
                "pemasukan": monthly_income[m],
                "pengeluaran": monthly_expense[m],
                "selisih": monthly_income[m] - monthly_expense[m],
            }
            for m in ("2026-08", "2026-09", "2026-10")
        },
        "total": {"pemasukan": total_in, "pengeluaran": total_out, "selisih": total_in - total_out},
        "hari_teramai": {"jumlah_nota": max_daily, "tanggal": busiest},
        "top5_keseluruhan": [{"menu": m, "unit": menu_units[m], "omzet": menu_revenue[m]} for m in top5],
        "menu_terlaris_oktober": {"menu": top_oct, "unit": oct_menu_units[top_oct]},
        "clean_ids": set(s_ids) | set(e_ids),
    }


def validate_primary_transactions(checks: list[dict], synthetic_ids: set[str]) -> dict:
    _, p_in_raw = read_csv_rows(DATASETS_DIR / "raw" / "transaksi_penjualan_primer_raw.csv")
    _, p_out_raw = read_csv_rows(DATASETS_DIR / "raw" / "transaksi_pengeluaran_primer_raw.csv")
    _, p_in_rev = read_csv_rows(DATASETS_DIR / "interim" / "penjualan_primer_review.csv")
    _, p_out_rev = read_csv_rows(DATASETS_DIR / "interim" / "pengeluaran_primer_review.csv")

    in_ids = [r["no"] for r in p_in_rev]
    out_ids = [r["no"] for r in p_out_rev]
    in_sum = sum(int(r["total"]) for r in p_in_rev)
    out_sum = sum(int(r["total"]) for r in p_out_rev)
    labels_ok = all(r["sumber_data"] == "primer" for r in p_in_rev + p_out_rev)
    no_overlap = len((set(in_ids) | set(out_ids)) & synthetic_ids) == 0

    record_check(
        checks, "transaksi_primer", "Data primer utuh (11 pemasukan Rp285.000, 13 pengeluaran Rp269.000) dan terpisah dari sintetis",
        (
            len(p_in_raw) == 11 and len(p_in_rev) == 11 and in_sum == 285_000
            and len(p_out_raw) == 13 and len(p_out_rev) == 13 and out_sum == 269_000
            and len(set(in_ids)) == 11 and len(set(out_ids)) == 13
            and labels_ok and no_overlap
        ),
        f"pemasukan={len(p_in_rev)} (Rp{in_sum:,}), pengeluaran={len(p_out_rev)} (Rp{out_sum:,}), terpisah={no_overlap}",
    )
    return {"pemasukan_baris": len(p_in_rev), "pemasukan_total": in_sum, "pengeluaran_baris": len(p_out_rev), "pengeluaran_total": out_sum}


def validate_intent_dataset_and_model(checks: list[dict]) -> dict:
    intent_dir = DATASETS_DIR / "intent"
    splits = {}
    expected_headers = ["id", "text", "intent", "group_id", "split"]
    valid_labels = {"pemasukan", "pengeluaran", "rekap", "di_luar_konteks"}

    # Try importing AE preprocessing for exact normalization check
    ae_normalize = None
    if str(AI_SERVICE_DIR) not in sys.path:
        sys.path.insert(0, str(AI_SERVICE_DIR))
    try:
        from app.preprocessing import normalize_text as ae_normalize  # type: ignore
    except Exception:
        ae_normalize = basic_normalize

    headers_ok = True
    all_rows = []
    for split_name in ("train", "validation", "test"):
        h, rows = read_csv_rows(intent_dir / f"intent_{split_name}.csv")
        if h != expected_headers:
            headers_ok = False
        splits[split_name] = rows
        all_rows.extend(rows)

    counts_ok = (len(splits["train"]) == 608 and len(splits["validation"]) == 88 and len(splits["test"]) == 144)
    schema_ok = all(
        r["id"].strip() != ""
        and 1 <= len(r["text"].strip()) <= 500
        and r["intent"] in valid_labels
        and r["group_id"].strip() != ""
        and r["split"] in ("train", "validation", "test")
        for r in all_rows
    )
    ids_unique = len({r["id"] for r in all_rows}) == len(all_rows)
    record_check(
        checks, "dataset_intent", "Struktur, jumlah (608/88/144 = 840), panjang teks 1-500, label valid, dan ID unik",
        headers_ok and counts_ok and schema_ok and ids_unique,
        f"train={len(splits['train'])}, val={len(splits['validation'])}, test={len(splits['test'])}, unique_id={len({r['id'] for r in all_rows})}",
    )

    # Leakage checks: group_id and normalized text across splits, single label per group_id
    group_splits: defaultdict[str, set[str]] = defaultdict(set)
    group_labels: defaultdict[str, set[str]] = defaultdict(set)
    norm_splits: defaultdict[str, set[str]] = defaultdict(set)
    empty_after_norm = 0
    for s_name, rows in splits.items():
        for r in rows:
            group_splits[r["group_id"]].add(s_name)
            group_labels[r["group_id"]].add(r["intent"])
            norm = ae_normalize(r["text"])
            if not norm:
                empty_after_norm += 1
            norm_splits[norm].add(s_name)

    group_leak = [g for g, ss in group_splits.items() if len(ss) > 1]
    group_multi_label = [g for g, ls in group_labels.items() if len(ls) > 1]
    text_leak = [t for t, ss in norm_splits.items() if len(ss) > 1]
    unique_norm_count = len(norm_splits)
    record_check(
        checks, "dataset_intent", "Tidak ada kebocoran group_id, label ganda per group, atau duplikat teks lintas split",
        not group_leak and not group_multi_label and not text_leak and empty_after_norm == 0,
        f"group_leak={len(group_leak)}, multi_label_group={len(group_multi_label)}, text_leak={len(text_leak)}, unique_norm={unique_norm_count}/{len(all_rows)}",
    )

    # 10 out-of-context boundary scenarios present in test split
    test_by_id = {r["id"]: r for r in splits["test"]}
    ooc_present = all(i in test_by_id and test_by_id[i]["intent"] == "di_luar_konteks" for i in OOC_BOUNDARY_IDS)
    record_check(
        checks, "dataset_intent", "10 skenario uji batas konteks (SYN-LK-175..179, 186..190) ada di intent_test.csv",
        ooc_present,
        f"ditemukan={sum(i in test_by_id and test_by_id[i]['intent'] == 'di_luar_konteks' for i in OOC_BOUNDARY_IDS)}/10",
    )

    # Evaluate local intent model artifact if present
    model_eval = {"available": False}
    model_path = AI_SERVICE_DIR / "models" / "intent_model.joblib"
    cfg_path = AI_SERVICE_DIR / "models" / "intent_config.json"
    if model_path.exists():
        try:
            import joblib  # type: ignore
            from sklearn.metrics import accuracy_score, classification_report, f1_score  # type: ignore

            model = joblib.load(model_path)
            threshold = 0.60
            if cfg_path.exists():
                threshold = float(json.loads(cfg_path.read_text(encoding="utf-8")).get("ambang_konfirmasi", 0.60))

            texts = [r["text"] for r in splits["test"]]
            y_true = [r["intent"] for r in splits["test"]]
            probs = model.predict_proba(texts)
            classes = list(model.classes_)
            y_pred = [str(classes[int(p.argmax())]) for p in probs]
            confs = [float(p.max()) for p in probs]

            acc = float(accuracy_score(y_true, y_pred))
            macro_f1 = float(f1_score(y_true, y_pred, average="macro"))
            report = classification_report(y_true, y_pred, output_dict=True, zero_division=0)

            errors = []
            low_conf_total = 0
            for r, pred, conf in zip(splits["test"], y_pred, confs):
                needs_confirm = conf < threshold
                if needs_confirm:
                    low_conf_total += 1
                if pred != r["intent"]:
                    errors.append({
                        "id": r["id"],
                        "text": r["text"],
                        "actual": r["intent"],
                        "predicted": pred,
                        "confidence": round(conf, 4),
                        "perlu_konfirmasi": needs_confirm,
                    })

            ooc_preds = [
                (r["id"], pred, conf, conf < threshold)
                for r, pred, conf in zip(splits["test"], y_pred, confs)
                if r["id"] in OOC_BOUNDARY_IDS
            ]
            ooc_pass = sum(1 for _, pred, _, need_c in ooc_preds if pred == "di_luar_konteks" and not need_c)

            record_check(
                checks, "model_intent", "Evaluasi model lokal intent v5 pada 144 pesan uji memenuhi target Macro F1 >= 0,95",
                macro_f1 >= 0.95 and ooc_pass == 10,
                (
                    f"accuracy={acc:.4f} ({sum(a == b for a, b in zip(y_true, y_pred))}/144), "
                    f"macro_f1={macro_f1:.4f}, threshold={threshold}, "
                    f"errors={len(errors)} (tertangkap konfirmasi={sum(e['perlu_konfirmasi'] for e in errors)}), "
                    f"ooc_10={ooc_pass}/10"
                ),
            )
            model_eval = {
                "available": True,
                "threshold": threshold,
                "accuracy": round(acc, 4),
                "macro_f1": round(macro_f1, 4),
                "correct": sum(a == b for a, b in zip(y_true, y_pred)),
                "total": len(y_true),
                "low_conf_flagged": low_conf_total,
                "ooc_boundary_pass": ooc_pass,
                "per_class": {
                    lbl: {
                        "precision": round(report[lbl]["precision"], 4),
                        "recall": round(report[lbl]["recall"], 4),
                        "f1": round(report[lbl]["f1-score"], 4),
                        "support": int(report[lbl]["support"]),
                    }
                    for lbl in ("pemasukan", "pengeluaran", "rekap", "di_luar_konteks")
                },
                "errors": errors,
            }
        except Exception as exc:
            model_eval = {"available": False, "error": str(exc)}

    return {
        "counts": {k: len(v) for k, v in splits.items()},
        "total": len(all_rows),
        "model_eval": model_eval,
    }


def validate_sentiment_dataset_and_model(checks: list[dict]) -> dict:
    sent_dir = DATASETS_DIR / "sentiment"
    expected_headers = ["id", "text", "sentiment", "source", "rating", "group_id", "split"]
    split_files = {
        "train": "sentiment_train.csv",
        "validation": "sentiment_validation.csv",
        "test": "sentiment_test.csv",
        "external_test": "sentiment_external_test.csv",
        "challenge_test": "sentiment_challenge_test.csv",
    }
    expected_counts = {"train": 892, "validation": 58, "test": 56, "external_test": 50, "challenge_test": 40}

    splits = {}
    headers_ok = True
    all_rows = []
    for name, fname in split_files.items():
        h, rows = read_csv_rows(sent_dir / fname)
        if h != expected_headers:
            headers_ok = False
        splits[name] = rows
        all_rows.extend(rows)

    counts_ok = all(len(splits[k]) == expected_counts[k] for k in split_files)
    schema_ok = all(
        r["id"].strip() != ""
        and 1 <= len(r["text"].strip()) <= 2000
        and r["sentiment"] in ("positif", "negatif")
        and r["group_id"].strip() != ""
        for r in all_rows
    )
    ids_unique = len({r["id"] for r in all_rows}) == len(all_rows)
    record_check(
        checks, "dataset_sentimen", "Struktur, jumlah V6 (1.096 baris di 5 split), label biner valid, dan ID unik",
        headers_ok and counts_ok and schema_ok and ids_unique,
        f"counts={{ {', '.join(f'{k}:{len(v)}' for k, v in splits.items())} }}, total={len(all_rows)}, unique_id={len({r['id'] for r in all_rows})}",
    )

    group_splits: defaultdict[str, set[str]] = defaultdict(set)
    text_splits: defaultdict[str, set[str]] = defaultdict(set)
    for name, rows in splits.items():
        for r in rows:
            group_splits[r["group_id"]].add(name)
            text_splits[basic_normalize(r["text"])].add(name)

    group_leak = [g for g, ss in group_splits.items() if len(ss) > 1]
    text_leak = [t for t, ss in text_splits.items() if len(ss) > 1]
    record_check(
        checks, "dataset_sentimen", "Tidak ada kebocoran group_id atau teks ter-normalisasi lintas 5 split V6",
        not group_leak and not text_leak,
        f"group_leak={len(group_leak)}, text_leak={len(text_leak)}",
    )

    balance = {
        name: dict(Counter(r["sentiment"] for r in rows))
        for name, rows in splits.items()
    }
    dev_balanced = all(
        balance[k].get("positif", 0) == balance[k].get("negatif", 0)
        for k in ("train", "validation", "test", "challenge_test")
    )
    record_check(
        checks, "dataset_sentimen", "Kelas positif/negatif seimbang pada train, validation, test, dan challenge_test",
        dev_balanced,
        f"distribusi={balance}",
    )

    # Evaluate local sentiment model if available
    model_eval = {"available": False}
    model_path = AI_SERVICE_DIR / "models" / "sentiment_model.joblib"
    if model_path.exists():
        try:
            import joblib  # type: ignore
            from sklearn.metrics import accuracy_score, f1_score  # type: ignore
            if str(AI_SERVICE_DIR) not in sys.path:
                sys.path.insert(0, str(AI_SERVICE_DIR))
            from app.sentiment_model import as_sentiment_model  # type: ignore

            model = as_sentiment_model(joblib.load(model_path))
            eval_results = {}
            for name in ("validation", "test", "challenge_test", "external_test"):
                rows = splits[name]
                y_true = [r["sentiment"] for r in rows]
                labels, confs = model.classify([r["text"] for r in rows])
                y_pred = [str(l) for l in labels]
                acc = float(accuracy_score(y_true, y_pred))
                mf1 = float(f1_score(y_true, y_pred, average="macro"))
                wrong = [
                    {"id": r["id"], "actual": r["sentiment"], "predicted": p, "confidence": round(float(c), 4)}
                    for r, p, c in zip(rows, y_pred, confs)
                    if p != r["sentiment"]
                ]
                eval_results[name] = {
                    "correct": len(rows) - len(wrong),
                    "total": len(rows),
                    "accuracy": round(acc, 4),
                    "macro_f1": round(mf1, 4),
                    "errors_count": len(wrong),
                }
            record_check(
                checks, "model_sentimen", "Evaluasi model lokal sentimen V6 pada 4 split evaluasi",
                eval_results["validation"]["macro_f1"] >= 0.90 and eval_results["test"]["macro_f1"] >= 0.90,
                ", ".join(f"{k}: acc={v['accuracy']:.3f} F1={v['macro_f1']:.3f} ({v['correct']}/{v['total']})" for k, v in eval_results.items()),
            )
            model_eval = {"available": True, "splits": eval_results}
        except Exception as exc:
            model_eval = {"available": False, "error": str(exc)}

    return {"counts": {k: len(v) for k, v in splits.items()}, "balance": balance, "model_eval": model_eval}


def main() -> int:
    as_json = "--json" in sys.argv
    checks: list[dict] = []

    menu_prices, menu_summary = validate_menu_reference(checks)
    synth_summary = validate_synthetic_transactions(checks, menu_prices)
    clean_ids = synth_summary.pop("clean_ids")
    primer_summary = validate_primary_transactions(checks, clean_ids)
    intent_summary = validate_intent_dataset_and_model(checks)
    sentiment_summary = validate_sentiment_dataset_and_model(checks)

    total = len(checks)
    passed = sum(1 for c in checks if c["passed"])
    failed = total - passed

    payload = {
        "summary": {"total_checks": total, "passed": passed, "failed": failed},
        "checks": checks,
        "menu": menu_summary,
        "transaksi_sintetis": synth_summary,
        "transaksi_primer": primer_summary,
        "intent": intent_summary,
        "sentimen": sentiment_summary,
    }

    if as_json:
        print(json.dumps(payload, ensure_ascii=False, indent=2))
    else:
        for c in checks:
            print(f"[{c['status']}] ({c['group']}) {c['name']} -> {c['detail']}")
        print(f"\nRingkasan: {passed}/{total} pemeriksaan LULUS ({failed} gagal).")

    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
