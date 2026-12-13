# Augmentasi teks sintetis (singkatan tidak baku dan salah ketik) untuk data latih intent.
import random
import pandas as pd

SLANG_ABBREVIATIONS: dict[str, list[str]] = {
    "tolong": ["tolg", "tlg", "tlong"],
    "catat": ["ctt", "catet", "ctat"],
    "sudah": ["udh", "sdh"],
    "belanja": ["blnja", "belnja"],
    "pengeluaran": ["pngeluaran", "pengluaran", "pngluaran"],
    "pemasukan": ["pmasukan", "pemasukn"],
    "berapa": ["brp"],
    "dengan": ["dgn"],
    "yang": ["yg"],
    "untuk": ["utk", "buat"],
    "tidak": ["ga", "gak", "nggak"],
    "tadi": ["td"],
}
SINGKATAN = SLANG_ABBREVIATIONS


# Sisipkan satu kesalahan ketik (hapus, tukar, atau gandakan huruf) untuk kata minimal 5 huruf.
def _introduce_typo(word: str, rng: random.Random) -> str:
    if len(word) < 5:
        return word

    index = rng.randrange(1, len(word) - 1)
    operation = rng.choice(["delete", "swap", "duplicate"])
    if operation == "delete":
        return word[:index] + word[index + 1 :]
    if operation == "swap":
        return word[:index] + word[index + 1] + word[index] + word[index + 2 :]
    return word[:index] + word[index] + word[index:]


# Ganti sebagian kata secara acak menjadi singkatan atau typo agar model tahan variasi chat.
def augment_text(text: str, rng: random.Random) -> str:
    augmented_words: list[str] = []
    for word in text.split():
        base_word = word.strip(".,!?").lower()
        if base_word in SLANG_ABBREVIATIONS and rng.random() < 0.5:
            augmented_words.append(rng.choice(SLANG_ABBREVIATIONS[base_word]))
        elif word.isalpha() and rng.random() < 0.15:
            augmented_words.append(_introduce_typo(word, rng))
        else:
            augmented_words.append(word)
    return " ".join(augmented_words)


# Buat maksimal `copies` variasi teks berbeda per baris lalu gabungkan dengan DataFrame asli.
def augment_df(df: pd.DataFrame, copies: int = 2, seed: int = 42) -> pd.DataFrame:
    rng = random.Random(seed)
    augmented_rows: list[dict[str, str]] = []

    for _, row in df.iterrows():
        for _ in range(copies):
            noisy_text = augment_text(row["text"], rng)
            if noisy_text != row["text"]:
                augmented_rows.append({"text": noisy_text, "intent": row["intent"]})

    return pd.concat([df[["text", "intent"]], pd.DataFrame(augmented_rows)], ignore_index=True)

