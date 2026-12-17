"""Local English to French translation of public company summaries."""

import logging
import re
from functools import lru_cache

from investor import db


@lru_cache(maxsize=1)
def _model(directory):
    import ctranslate2
    import sentencepiece

    return (
        sentencepiece.SentencePieceProcessor(
            model_file=str(directory / "sentencepiece.model")
        ),
        ctranslate2.Translator(str(directory / "model"), intra_threads=2),
    )


@lru_cache(maxsize=512)
def translate_summary(summary: str | None) -> str | None:
    directory = db.DATA_DIR / "models" / "translate-en_fr-1_9"
    if not summary or not directory.is_dir():
        return None
    try:
        tokenizer, translator = _model(directory)
        sentences = re.split(
            r"(?<!\b[A-Z]\.)(?<!Inc\.)(?<!Ltd\.)(?<=[.!?])\s+(?=[A-Z])", summary
        )
        tokens = tokenizer.encode(sentences, out_type=str)
        if any(len(line) > 500 for line in tokens):
            return None
        results = translator.translate_batch(
            tokens, beam_size=3, max_decoding_length=768
        )
        return "\n".join(
            "".join(r.hypotheses[0]).replace("▁", " ").strip() for r in results
        )
    except Exception:
        logging.getLogger(__name__).exception("Traduction locale indisponible")
        return None
