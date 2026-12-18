"""Agentris sales dashboard for Streamlit Community Cloud."""
from hashlib import sha256
from pathlib import Path

import altair as alt
import pandas as pd
import streamlit as st

from sales import DEMO, REQUIRED, filter_sales, read_sales, summarize

st.set_page_config(page_title="Analisis penjualan | Agentris", page_icon="📊", layout="wide")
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
    channel, details = st.tabs(["Asal pesanan", "Rincian penjualan"])
    with channel:
        portions(df, "kanal", "Omzet menurut asal pesanan")
        st.caption("Umum mencakup semua penanda pembeli selain GoFood dan ShopeeFood.")
        if "metode_bayar" in df:
            portions(df, "metode_bayar", "Porsi omzet per metode bayar")
        if "jam" in df:
            grid = df.groupby([df.tanggal.dt.dayofweek.rename("hari"), "jam"]).id_transaksi.nunique()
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


def account_report():
    # Only the private, same-origin mount can accept an aggregate in its session.
    if st.get_option("server.baseUrlPath").strip("/") != "streamlit":
        st.info("Buka Analisis penjualan dari dasbor Agentris.")
        return
    bridge = st.components.v2.component(
        "agentris_summary", js=Path(__file__).with_name("summary.js").read_text(encoding="utf8")
    )
    state = bridge(key="report", on_summary_change=lambda: None, height=0)
    if not state.summary:
        st.info("Menunggu ringkasan dari dasbor Agentris.")
        return
    data = state.summary
    balance = data["balance"]
    for col, label, field in zip(st.columns(3), ["Pemasukan", "Pengeluaran", "Sisa Pemasukan"],
                                 ["pemasukan", "pengeluaran", "selisih"]):
        col.metric(label, rupiah(balance[field]), border=True)
    st.caption("Sisa pemasukan adalah pemasukan dikurangi pengeluaran yang tercatat.")
    info = data["highlights"]
    if not info["totalNota"]:
        st.info("Belum ada penjualan pada periode ini.")
        return
    trend, menus, channels = st.tabs(["Penjualan harian", "Menu terlaris", "Asal pesanan"])
    with trend:
        st.write(f'{number(info["totalNota"])} nota dengan rata-rata {rupiah(info["averageOrderValue"])} per nota.')
        days = pd.DataFrame(data["days"]).rename(columns={"day": "Tanggal", "total": "Pemasukan (Rp)"})
        st.bar_chart(days, x="Tanggal", y="Pemasukan (Rp)", color=BLUE, height=250)
        with st.expander("Lihat angka per hari"):
            st.dataframe(days, hide_index=True)
    with menus:
        top = pd.DataFrame(data["menus"]).rename(columns={
            "name": "Menu", "sold": "Terjual", "revenue": "Omzet (Rp)"
        })
        st.dataframe(top, hide_index=True, column_config={
            "Terjual": st.column_config.ProgressColumn(min_value=0, max_value=max(1, int(top.Terjual.max())), format="%d")
        })
    with channels:
        st.dataframe(pd.DataFrame(data["channels"]).rename(columns={
            "name": "Asal pesanan", "total": "Omzet (Rp)"
        }), hide_index=True)


def main():
    if st.query_params.get("mode") == "agentris":
        account_report()
        return
    # Reserve the final position for optional tools, even when a file is invalid.
    report = st.container()
    with st.expander("Untuk tim · Coba data penjualan lain"):
        st.caption("Gunakan data anonim. Berkas diproses di server tanpa mengubah catatan Agentris.")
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

    st.badge(source, icon=":material/analytics:")
    st.title("Analisis penjualan", anchor=False)
    first, last = df.tanggal.min().date(), df.tanggal.max().date()
    interval = (first, last)
    with st.sidebar:
        st.header("Pilih penjualan")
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

        st.divider()
        st.caption("Untuk melihat transaksi warung, buka Analisis penjualan dari dasbor Agentris.")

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
