"""Agentris sales dashboard for Streamlit Community Cloud."""
from hashlib import sha256
from pathlib import Path

import altair as alt
import pandas as pd
import streamlit as st

from sales import DEMO, REQUIRED, filter_sales, read_sales, summarize

st.set_page_config(page_title="Analisis penjualan | Agentris", page_icon="📊", layout="wide")
st.html(Path(__file__).with_name("dashboard.css"))
BLUE, TEAL = "#155DFC", "#007D61"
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
    daily["juta"] = daily.omzet / 1_000_000
    left, right = st.columns([3, 2])
    with left, st.container(border=True):
        st.markdown("#### Omzet harian")
        points = daily.assign(tanggal=daily.tanggal.dt.strftime("%Y-%m-%dT00:00:00"))
        trend = alt.Chart(alt.Data(values=points.to_dict("records"))).mark_bar(color=BLUE, cornerRadiusTopLeft=3, cornerRadiusTopRight=3).encode(
            x=alt.X("tanggal:T", title=None, axis=alt.Axis(format="%d/%m", tickCount=5)),
            y=alt.Y("juta:Q", title="Juta rupiah"),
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
    with st.container(border=True):
        portions(df, "kanal", "Porsi omzet per kanal")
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
    if "jam" not in df or "metode_bayar" not in df:
        st.caption("Tambahkan kolom jam untuk melihat jam ramai atau metode_bayar untuk melihat cara pembayaran.")
    with st.expander("Lihat rincian harian dan semua menu"):
        st.dataframe(daily[["hari", "nota", "nilai"]].rename(columns={
            "hari": "Tanggal", "nota": "Nota", "nilai": "Omzet"
        }), hide_index=True)
        st.dataframe(ranking.rename(columns={
            "jenis_makanan": "Menu", "unit": "Unit", "omzet": "Omzet (Rp)"
        }), hide_index=True)


def main():
    if st.query_params.get("mode") == "agentris":
        # Only static code is served here. Account data stays in the browser.
        st.html(Path(__file__).with_name("live.html"), unsafe_allow_javascript=True)
        return
    with st.sidebar:
        st.markdown("### Sumber data")
        upload = st.file_uploader("Ganti data penjualan", type=["csv", "xlsx"], max_upload_size=5)
        st.caption("Gunakan data tanpa identitas pelanggan. Berkas diproses di server dan tidak ditulis ke database.")
        with st.expander("Format berkas"):
            st.write("Kolom wajib: " + ", ".join(REQUIRED) + ".")
            st.write("Opsional: sumber_data, metode_bayar, jam. Gunakan rupiah bulat dan tanggal YYYY-MM-DD.")
            st.download_button("Unduh CSV simulasi", DEMO.read_bytes(), file_name=DEMO.name)
    try:
        if upload is None:
            df = demo(DEMO.read_bytes())
            key, source = "demo", "Simulasi • Data contoh, bukan penjualan aktual warung"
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

    with st.sidebar:
        st.markdown("### Filter penjualan")
        first, last = df.tanggal.min().date(), df.tanggal.max().date()
        interval = st.date_input("Rentang tanggal", (first, last), min_value=first, max_value=last,
                                 format="DD/MM/YYYY", key=key + "date")
        channels = st.multiselect("Kanal", sorted(df.kanal.unique()), key=key + "channel",
                                  placeholder="Semua kanal")
        menus = st.multiselect("Menu", sorted(df.jenis_makanan.unique()), key=key + "menu",
                               placeholder="Semua menu")
        payments = st.multiselect(
            "Metode bayar", sorted(df.metode_bayar.unique()) if "metode_bayar" in df else [],
            disabled="metode_bayar" not in df, key=key + "pay",
            placeholder="Semua metode" if "metode_bayar" in df else "Tidak ada di berkas",
        )

    st.caption("AGENTRIS    /    " + source)
    st.title("Analisis penjualan", anchor=False)
    if len(interval) != 2:
        st.info("Pilih tanggal akhir untuk melengkapi periode.")
        return
    start, end = interval
    st.caption(f"{start:%d/%m/%Y} sampai {end:%d/%m/%Y} · Buka panel samping untuk mengubah filter.")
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
