"""Agentris standalone sales analytics dashboard for Streamlit."""
from hashlib import sha256

from datetime import date

import altair as alt
import pandas as pd
import streamlit as st

from forecast import day_name_id, load_forecast_model, wib_tomorrow
from sales import DEMO, REQUIRED, filter_sales, read_sales, summarize

st.set_page_config(page_title="Dashboard Streamlit | Agentris Data Science", page_icon="📊", layout="wide")
# Keep long rupiah values and menu names readable in narrow columns.
st.html("""
<style>
[data-testid="stMetric"] { container-type: inline-size }
[data-testid="stMetricValue"] > div {
    font-size: clamp(1rem, 13cqw, 2rem);
    white-space: normal;
    overflow-wrap: anywhere;
}
</style>
""")
BLUE, TEAL = "#155DFC", "#007D61"
MONTHS = "Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember".split()
DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]


def number(value):
    return f"{value:,}".replace(",", ".")


def rupiah(value):
    return "Rp" + number(value)


@st.cache_data(show_spinner=False)
def demo(data):
    return read_sales(data, DEMO.name)


@st.cache_resource(show_spinner=False)
def forecast_model():
    return load_forecast_model()


CATEGORY_ORDER = ["Soto", "Penyetan", "Nasi Goreng", "Minuman", "Donat"]


def render_forecast_tab():
    model = forecast_model()
    tomorrow = wib_tomorrow()

    st.markdown("#### Saran persiapan porsi per menu")
    st.caption(
        "Perkiraan jumlah porsi yang perlu disiapkan berdasarkan kebiasaan penjualan sebelumnya. "
        "Gunakan sebagai acuan awal dan sesuaikan lagi dengan cuaca, hari ramai, atau pesanan khusus di warung."
    )

    col_date, col_horizon, col_cat = st.columns([2, 2, 4])
    with col_date:
        target_date = st.date_input(
            "Pilih tanggal",
            value=tomorrow,
            min_value=date(2026, 8, 8),
            max_value=date(2027, 12, 31),
            format="DD/MM/YYYY",
            key="forecast_target_date",
        )
    with col_horizon:
        horizon_label = st.radio(
            "Lihat untuk",
            options=["1 hari", "7 hari"],
            horizontal=True,
            key="forecast_horizon",
        )
    raw_categories = {str(item["kategori"]) for item in model.menus}
    ordered_categories = [cat for cat in CATEGORY_ORDER if cat in raw_categories] + sorted(
        raw_categories - set(CATEGORY_ORDER)
    )
    with col_cat:
        selected_cat = st.radio(
            "Kategori menu",
            options=["Semua", *ordered_categories],
            horizontal=True,
            key="forecast_category",
        )

    show_zero = st.checkbox(
        "Tampilkan juga menu dengan saran 0 porsi",
        value=False,
        key="forecast_show_zero",
    )

    if horizon_label == "1 hari":
        preds = pd.DataFrame(model.predict(target_date))
        if selected_cat != "Semua":
            preds = preds[preds["kategori"] == selected_cat].copy()

        active_preds = preds[preds["prediksi_porsi"] > 0].copy()
        zero_count = len(preds) - len(active_preds)
        total_portions = int(preds["prediksi_porsi"].sum()) if not preds.empty else 0
        top_row = active_preds.iloc[0] if not active_preds.empty else None

        c1, c2, c3 = st.columns(3)
        c1.metric(
            f"Total saran ({day_name_id(target_date)}, {target_date.strftime('%d/%m')})",
            f"{number(total_portions)} porsi",
            border=True,
        )
        if top_row is not None:
            c2.metric(
                f"Paling banyak dibutuhkan ({int(top_row['prediksi_porsi'])} porsi)",
                str(top_row["nama_menu"]),
                border=True,
            )
        else:
            c2.metric("Paling banyak dibutuhkan", "-", border=True)
        c3.metric(
            "Menu perlu disiapkan",
            f"{len(active_preds)} dari {len(preds)} menu",
            border=True,
        )

        visible = preds if show_zero else active_preds
        if visible.empty:
            st.info(
                "Pada kategori ini tidak ada menu dengan saran di atas 0 porsi untuk hari pilihan. "
                "Centang opsi di atas untuk melihat seluruh daftar menu."
            )
        else:
            left_f, right_f = st.columns([3, 2])
            with left_f, st.container(border=True):
                st.markdown("#### Menu yang perlu disiapkan")
                chart_df = active_preds if not active_preds.empty else visible.head(10)
                base = alt.Chart(chart_df).encode(
                    y=alt.Y(
                        "nama_menu:N",
                        title=None,
                        sort=chart_df["nama_menu"].tolist(),
                        axis=alt.Axis(labelLimit=180),
                    ),
                    x=alt.X("prediksi_porsi:Q", title="Jumlah porsi", axis=alt.Axis(tickMinStep=1)),
                    tooltip=[
                        alt.Tooltip("nama_menu:N", title="Menu"),
                        alt.Tooltip("kategori:N", title="Kategori"),
                        alt.Tooltip("prediksi_porsi:Q", title="Saran porsi"),
                    ],
                )
                bars = base.mark_bar(color=TEAL, cornerRadiusEnd=4)
                labels = base.mark_text(align="left", dx=5, color="#1F2937").encode(
                    text=alt.Text("prediksi_porsi:Q", format="d")
                )
                st.altair_chart(
                    (bars + labels).properties(height=max(240, 28 * len(chart_df))),
                    width="stretch",
                )
            with right_f, st.container(border=True):
                st.markdown("#### Daftar saran porsi")
                table_df = visible[["nama_menu", "kategori", "prediksi_porsi"]].rename(
                    columns={
                        "nama_menu": "Menu",
                        "kategori": "Kategori",
                        "prediksi_porsi": "Saran porsi",
                    }
                )
                st.dataframe(
                    table_df,
                    hide_index=True,
                    width="stretch",
                    column_config={
                        "Menu": st.column_config.TextColumn("Menu", width="large"),
                        "Kategori": st.column_config.TextColumn("Kategori", width="medium"),
                        "Saran porsi": st.column_config.NumberColumn("Saran porsi", format="%d porsi"),
                    },
                )
                csv_bytes = table_df.to_csv(index=False).encode("utf-8")
                st.download_button(
                    "Unduh daftar belanja (CSV)",
                    data=csv_bytes,
                    file_name=f"saran_porsi_{target_date.isoformat()}.csv",
                    mime="text/csv",
                    key="download_forecast_csv",
                )
        if zero_count > 0 and not show_zero:
            st.caption(
                f"{zero_count} menu lainnya jarang terjual pada hari ini (saran 0 porsi) dan disembunyikan agar daftar lebih ringkas. "
                "Menu tersebut tetap bisa disiapkan secukupnya jika ada pelanggan tetap."
            )
    else:
        horizon = model.predict_range(target_date, days=7)
        daily_rows = []
        detail_rows = []
        for day_item in horizon:
            items = day_item["predictions"]
            if selected_cat != "Semua":
                items = [row for row in items if row["kategori"] == selected_cat]
            short_label = f"{day_item['hari'][:3]} {day_item['tanggal'][8:10]}/{day_item['tanggal'][5:7]}"
            daily_rows.append(
                {
                    "tanggal": day_item["tanggal"],
                    "hari_lengkap": f"{day_item['hari']}, {day_item['tanggal'][8:10]}/{day_item['tanggal'][5:7]}",
                    "label": short_label,
                    "total_porsi": sum(int(row["prediksi_porsi"]) for row in items),
                }
            )
            for row in items:
                detail_rows.append(
                    {
                        "Menu": row["nama_menu"],
                        "Kategori": row["kategori"],
                        "Tanggal": short_label,
                        "Porsi": int(row["prediksi_porsi"]),
                    }
                )

        daily_df = pd.DataFrame(daily_rows)
        total_week = int(daily_df["total_porsi"].sum()) if not daily_df.empty else 0
        busiest = daily_df.sort_values("total_porsi", ascending=False).iloc[0] if not daily_df.empty else None

        pivot = (
            pd.DataFrame(detail_rows)
            .pivot(index=["Menu", "Kategori"], columns="Tanggal", values="Porsi")
            .fillna(0)
            .astype(int)
            if detail_rows
            else pd.DataFrame()
        )
        if not pivot.empty:
            ordered_cols = [row["label"] for row in daily_rows if row["label"] in pivot.columns]
            pivot = pivot[ordered_cols]
            pivot["Total 7 hari"] = pivot.sum(axis=1)
            pivot = pivot.sort_values(["Total 7 hari", "Menu"], ascending=[False, True]).reset_index()

        top_week = pivot.iloc[0] if not pivot.empty and int(pivot.iloc[0]["Total 7 hari"]) > 0 else None
        c1, c2, c3 = st.columns(3)
        c1.metric("Total saran 7 hari", f"{number(total_week)} porsi", border=True)
        if busiest is not None:
            c2.metric(
                f"Hari paling ramai ({int(busiest['total_porsi'])} porsi)",
                str(busiest["hari_lengkap"]),
                border=True,
            )
        if top_week is not None:
            c3.metric(
                f"Terbanyak 7 hari ({int(top_week['Total 7 hari'])} porsi)",
                str(top_week["Menu"]),
                border=True,
            )
        else:
            c3.metric("Terbanyak 7 hari", "-", border=True)

        with st.container(border=True):
            st.markdown("#### Perkiraan total porsi 7 hari ke depan")
            base_7d = alt.Chart(daily_df).encode(
                x=alt.X("label:N", title=None, sort=daily_df["label"].tolist(), axis=alt.Axis(labelAngle=0)),
                y=alt.Y("total_porsi:Q", title="Total porsi", axis=alt.Axis(tickMinStep=1)),
                tooltip=[
                    alt.Tooltip("hari_lengkap:N", title="Hari"),
                    alt.Tooltip("total_porsi:Q", title="Total saran porsi"),
                ],
            )
            bars_7d = base_7d.mark_bar(color=BLUE, cornerRadiusTopLeft=4, cornerRadiusTopRight=4)
            labels_7d = base_7d.mark_text(dy=-8, color="#1F2937").encode(
                text=alt.Text("total_porsi:Q", format="d")
            )
            st.altair_chart((bars_7d + labels_7d).properties(height=240), width="stretch")

        if not pivot.empty:
            active_pivot = pivot[pivot["Total 7 hari"] > 0].copy()
            zero_week_count = len(pivot) - len(active_pivot)
            visible_pivot = pivot if show_zero else active_pivot

            st.markdown("#### Rincian saran porsi per hari")
            if visible_pivot.empty:
                st.info(
                    "Pada kategori ini tidak ada menu dengan saran di atas 0 porsi selama 7 hari pilihan. "
                    "Centang opsi di atas untuk melihat seluruh daftar menu."
                )
            else:
                st.dataframe(
                    visible_pivot,
                    hide_index=True,
                    width="stretch",
                    column_config={
                        "Menu": st.column_config.TextColumn("Menu", width="large"),
                        "Kategori": st.column_config.TextColumn("Kategori", width="medium"),
                        "Total 7 hari": st.column_config.NumberColumn("Total 7 hari", format="%d porsi"),
                    },
                )
                csv_7d = visible_pivot.to_csv(index=False).encode("utf-8")
                st.download_button(
                    "Unduh rencana 7 hari (CSV)",
                    data=csv_7d,
                    file_name=f"saran_porsi_7hari_{target_date.isoformat()}.csv",
                    mime="text/csv",
                    key="download_forecast_7d_csv",
                )
            if zero_week_count > 0 and not show_zero:
                st.caption(
                    f"{zero_week_count} menu dengan total 0 porsi selama 7 hari disembunyikan agar tabel mudah dibaca. "
                    "Centang opsi di atas bila ingin melihat seluruh menu."
                )


def portions(df, field, title):
    totals = df.groupby(field, as_index=False).subtotal.sum().sort_values("subtotal", ascending=False)
    totals["Porsi"] = totals.subtotal / totals.subtotal.sum()
    totals["Omzet"] = totals.subtotal.map(rupiah)
    st.markdown(f"#### {title}")
    st.dataframe(
        totals.rename(columns={field: "Kategori"})[["Kategori", "Porsi", "Omzet"]],
        column_config={"Porsi": st.column_config.ProgressColumn(
            "Porsi", min_value=0, max_value=1, format="percent"
        )}, hide_index=True, width="stretch",
    )


def charts(df, ranking):
    daily = df.groupby("tanggal", as_index=False).agg(
        omzet=("subtotal", "sum"), nota=("id_transaksi", "nunique")
    )
    daily["nilai"] = daily.omzet.map(rupiah)
    daily["hari"] = daily.tanggal.dt.strftime("%d/%m/%Y")
    daily["ribu"] = daily.omzet / 1_000
    left, right = st.columns([3, 2])
    with left, st.container(border=True):
        st.markdown("#### Omzet harian")
        points = daily.assign(tanggal=daily.tanggal.dt.strftime("%Y-%m-%dT00:00:00"))
        trend = alt.Chart(alt.Data(values=points.to_dict("records"))).mark_bar(color=BLUE, cornerRadiusTopLeft=3, cornerRadiusTopRight=3).encode(
            x=alt.X("tanggal:T", title=None, axis=alt.Axis(format="%d/%m", tickCount=5)),
            y=alt.Y("ribu:Q", title="Ribu rupiah"),
            tooltip=[alt.Tooltip("hari:N", title="Tanggal"), alt.Tooltip("nilai:N", title="Omzet"),
                     alt.Tooltip("nota:Q", title="Nota")],
        )
        st.altair_chart(trend.properties(height=225), width="stretch")
        st.caption(f"Nota terbanyak dalam sehari: {number(daily.nota.max())}. "
                   "Hari tanpa catatan tidak ikut dihitung.")
    with right, st.container(border=True):
        st.markdown("#### Menu terlaris")
        top = ranking.head(5).copy()
        top["nilai"] = top.omzet.map(rupiah)
        bars = alt.Chart(top).mark_bar(color=TEAL, cornerRadiusEnd=4).encode(
            y=alt.Y("jenis_makanan:N", title=None, sort=top.jenis_makanan.tolist(),
                    axis=alt.Axis(labelLimit=105)),
            x=alt.X("unit:Q", title="Unit terjual", axis=alt.Axis(tickMinStep=1)),
            tooltip=[alt.Tooltip("jenis_makanan:N", title="Menu"), alt.Tooltip("unit:Q", title="Unit"),
                     alt.Tooltip("nilai:N", title="Omzet")],
        )
        st.altair_chart(bars.properties(height=225), width="stretch")
        st.caption("Jika jumlah unit sama, omzet yang lebih tinggi didahulukan.")
    forecast_tab, channel, details = st.tabs(["Saran persiapan porsi", "Asal pesanan", "Rincian penjualan"])
    with forecast_tab:
        render_forecast_tab()
    with channel:
        portions(df, "kanal", "Omzet menurut asal pesanan")
        st.caption("Umum mencakup semua penanda pembeli selain GoFood dan ShopeeFood.")
        if "metode_bayar" in df:
            portions(df, "metode_bayar", "Porsi omzet per metode bayar")
        if "jam" in df:
            grid = df.groupby([df.tanggal.dt.day_of_week.rename("hari"), "jam"]).id_transaksi.nunique()
            grid = grid.rename("nota").reset_index()
            grid["hari"] = grid.hari.map(dict(enumerate(DAYS)))
            st.markdown("#### Jumlah nota menurut hari dan jam")
            heat = alt.Chart(grid).mark_rect().encode(
                x=alt.X("jam:O", title="Jam"), y=alt.Y("hari:N", title=None, sort=DAYS),
                color=alt.Color("nota:Q", title="Nota", scale=alt.Scale(scheme="blues")),
                tooltip=["hari", "jam", "nota"],
            )
            st.altair_chart(heat, width="stretch")
    with details:
        st.dataframe(daily[["hari", "nota", "nilai"]].rename(columns={
            "hari": "Tanggal", "nota": "Nota", "nilai": "Omzet"
        }), hide_index=True)
        st.dataframe(ranking.rename(columns={
            "jenis_makanan": "Menu", "unit": "Unit", "omzet": "Omzet (Rp)"
        }), hide_index=True)


def main():
    # Reserve the final position for optional tools, even when a file is invalid.
    report = st.container()
    with st.expander("Unggah atau ganti data penjualan (CSV / Excel)"):
        st.caption("Gunakan data anonim. Berkas diproses terpisah di dasbor Streamlit ini tanpa menyentuh database aplikasi web Agentris.")
        upload = st.file_uploader("Pilih CSV atau Excel", type=["csv", "xlsx"], max_upload_size=5)
        st.write("Kolom wajib: " + ", ".join(REQUIRED) + ".")
        st.write("Opsional: sumber_data, metode_bayar, jam. Gunakan rupiah bulat dan tanggal YYYY-MM-DD.")
        st.download_button("Unduh contoh penjualan", DEMO.read_bytes(), file_name=DEMO.name)
    with report:
        show_report(upload)


def month_name(value):
    if value == "all":
        return "Semua bulan"
    if value == "custom":
        return "Pilih tanggal"
    if isinstance(value, str):
        value = pd.Period(value, freq="M")
    return f"{MONTHS[value.month - 1]} {value.year}"


def show_report(upload):
    try:
        if upload is None:
            df = demo(DEMO.read_bytes())
            key, source = "demo", "Data simulasi"
        else:
            data = upload.getvalue()
            key = sha256(data).hexdigest()
            df = read_sales(data, upload.name)
            source = "Berkas unggahan"
            if "sumber_data" in df:
                source += " • " + df.sumber_data.iloc[0].capitalize()
    except ValueError as exc:
        st.error(str(exc))
        st.info("Perbaiki berkas atau hapus unggahan untuk kembali ke simulasi.")
        return

    st.badge(f"Streamlit Dashboard · {source}", icon=":material/analytics:")
    st.title("Analisis Penjualan Agentris", anchor=False)
    first, last = df.tanggal.min().date(), df.tanggal.max().date()
    interval = (first, last)
    with st.sidebar:
        st.markdown("### Agentris · Data Science")
        st.caption("Dasbor analisis penjualan berbasis Streamlit untuk Soto Batok & Penyetan Pak Tris.")
        st.divider()
        st.header("Filter penjualan")
        months = sorted(df.tanggal.dt.strftime("%Y-%m").unique(), reverse=True)
        period = st.selectbox("Periode penjualan", ["all", *months, "custom"],
                              format_func=month_name, key=key + "period")
        if period == "custom":
            interval = st.date_input("Rentang tanggal", interval, min_value=first,
                                     max_value=last, format="DD/MM/YYYY", key=key + "date")
        elif period != "all":
            period = pd.Period(period, freq="M")
            interval = (max(first, period.start_time.date()), min(last, period.end_time.date()))
        channels = st.multiselect("Asal pesanan", sorted(df.kanal.unique()),
                                          key=key + "channel", placeholder="Semua sumber")
        menus = st.multiselect("Menu", sorted(df.jenis_makanan.unique()),
                                       key=key + "menu", placeholder="Semua menu")
        payments = []
        if "metode_bayar" in df:
            payments = st.multiselect("Cara bayar", sorted(df.metode_bayar.unique()),
                                               key=key + "pay", placeholder="Semua cara bayar")
        if channels or menus or payments:
            def reset():
                for suffix in ("channel", "menu", "pay"):
                    st.session_state.pop(key + suffix, None)
            st.button("Hapus filter", on_click=reset)

    if len(interval) != 2:
        st.info("Pilih tanggal akhir untuk melengkapi periode.")
        return
    start, end = interval
    period_text = f"{start.day} {month_name(start)} sampai {end.day} {month_name(end)}"
    if upload is None:
        period_text += " · Contoh perhitungan, bukan hasil penjualan warung."
    st.caption(period_text)
    selected = filter_sales(df, start, end, channels, menus, payments)
    if selected.empty:
        st.info("Tidak ada data untuk filter ini")
        return
    revenue, count, average, ranking = summarize(selected)
    if menus:
        st.info("Omzet dan rata-rata hanya mencakup menu terpilih. Setiap nota dihitung sekali.")
    best = ranking.iloc[0]
    cards = st.columns(4)
    for card, label, value in zip(cards, ["Omzet", "Jumlah nota", "Rata-rata per nota", "Menu terlaris"],
                                  [rupiah(revenue), number(count), rupiah(average), best.jenis_makanan]):
        card.metric(label, value, border=True)
    charts(selected, ranking)


main()
