import unittest
from datetime import date
from io import BytesIO
from pathlib import Path

import pandas as pd
from streamlit.testing.v1 import AppTest

from sales import DEMO, filter_sales, read_sales, summarize

APP = Path(__file__).with_name("app.py")
SAMPLE = b"""id_transaksi,tanggal,nama_pembeli,jenis_makanan,jumlah,harga_satuan,subtotal,id_detail,total_transaksi,metode_bayar,jam
A,2024-02-29,GoFood,Soto,2,10000,20000,A1,23000,QRIS,09:15
A,2024-02-29,GoFood,Teh,1,3000,3000,A2,23000,QRIS,09:15
B,2024-03-01,Umum,Teh,2,3000,6000,B1,6000,Tunai,11:30
"""


class SalesTest(unittest.TestCase):
    def test_demo(self):
        df = read_sales(DEMO.read_bytes(), DEMO.name)
        total, count, avg, top = summarize(df)
        self.assertEqual((total, count, avg), (26490000, 1148, 23075))
        self.assertEqual((top.iloc[0].jenis_makanan, top.iloc[0].unit), ("Teh es", 350))
        self.assertEqual(set(df.kanal), {"Umum", "GoFood", "ShopeeFood"})
        for month, expected in [(8, 9193000), (9, 8795500), (10, 8501500)]:
            month_df = df[df.tanggal.dt.month == month]
            self.assertEqual(summarize(month_df)[0], expected)
            self.assertEqual(month_df.drop_duplicates("id_transaksi").total_transaksi.sum(), expected)
        self.assertEqual(summarize(month_df)[3].unit.head(3).tolist(), [115, 113, 98])

    def test_excel(self):
        buf = BytesIO()
        pd.read_csv(BytesIO(SAMPLE), parse_dates=["tanggal"]).to_excel(buf, index=False)
        df = read_sales(buf.getvalue(), "sales.xlsx")
        self.assertEqual(summarize(df)[:3], (29000, 2, 14500))
        selected = filter_sales(df, "2024-02-29", "2024-02-29", ["GoFood"], ["Teh"], ["QRIS"])
        self.assertEqual(summarize(selected)[:3], (3000, 1, 3000))

    def test_invalid(self):
        for old, new, field in [
            (b"subtotal", b"wrong", "subtotal"), (b"23000", b"23001", "total_transaksi"),
            (b"20000", b"19000", "subtotal"), (b"A2", b"A1", "id_detail"),
            (b"09:15", b"25:00", "jam"), (b"QRIS", b"Cash", "metode_bayar"),
            (b"2024-02-29", b"2023-02-29", "tanggal"), (b"Soto", b"", "jenis_makanan"),
            (b"10000", b"-1", "harga_satuan"), (b"10000", b"1.5", "harga_satuan"),
        ]:
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, field):
                read_sales(SAMPLE.replace(old, new, 1), "sales.csv")
        for data, name in [(b"", "empty.csv"), (b"broken", "bad.xlsx"), (SAMPLE.splitlines()[0], "a.csv")]:
            with self.assertRaises(ValueError):
                read_sales(data, name)

    def test_rounding_and_ties(self):
        df = pd.DataFrame({"id_transaksi": ["A", "B"], "subtotal": [1, 2],
                           "jenis_makanan": ["Ayam", "Soto"], "jumlah": [1, 1]})
        self.assertEqual(summarize(df)[2], 2)
        self.assertEqual(summarize(df)[3].iloc[0].jenis_makanan, "Soto")
        df["subtotal"] = 2
        self.assertEqual(summarize(df)[3].iloc[0].jenis_makanan, "Ayam")

    def test_private_mode_never_falls_back_to_simulation(self):
        app = AppTest.from_file(str(APP), default_timeout=20)
        app.query_params["mode"] = "agentris"
        app.run()
        self.assertFalse(app.exception)
        self.assertFalse(app.file_uploader)
        self.assertFalse(app.metric)

    def test_ui(self):
        app = AppTest.from_file(str(APP), default_timeout=20).run()
        self.assertFalse(app.exception)
        self.assertEqual(app.metric[0].value, "Rp26.490.000")
        self.assertEqual(len(app.multiselect), 2)
        app.sidebar.selectbox[0].select("2026-10").run()
        self.assertEqual(app.metric[0].value, "Rp8.501.500")
        app.selectbox[0].select("custom").run()
        app.date_input[0].set_value((date(2026, 10, 1), date(2026, 10, 31))).run()
        self.assertEqual(app.metric[3].value, "Soto ayam")
        app.file_uploader[0].upload("sales.csv", SAMPLE, "text/csv").run()
        self.assertFalse(app.exception)
        self.assertEqual(app.metric[0].value, "Rp29.000")
        app.multiselect[2].select("QRIS").run()
        self.assertEqual(app.metric[0].value, "Rp23.000")
        app.multiselect[1].select("Teh").run()
        self.assertEqual(app.metric[0].value, "Rp3.000")
        app.multiselect[0].select("Umum").run()
        self.assertEqual(app.info[0].value, "Tidak ada data untuk filter ini")
        app.file_uploader[0].clear().run()
        app.file_uploader[0].upload("bad.csv", b"id\n1", "text/csv").run()
        self.assertIn("id_transaksi", app.error[0].value)
        self.assertFalse(app.metric)
        self.assertFalse(app.exception)


if __name__ == "__main__":
    unittest.main()
