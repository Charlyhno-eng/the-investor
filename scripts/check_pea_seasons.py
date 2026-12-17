"""Numerical and timing checks for the seasons experiments."""

import numpy as np
from audit_pea_seasons import rules as adjusted
from hedge_pea_seasons import policies
from study_pea_seasons import engine, inputs, ledger, parity, rules


def main():
    df, lag, _ = inputs()
    p = df.values
    start = 450
    days = df.index.strftime("%Y-%m-%d").tolist()
    t = engine.targets(days, p[:, 0])
    for fee in [0.0012, 0.0024]:
        for whole in [True, False]:
            a = engine.books(days, p[:, 0], start, 10000, fee, whole, target=t)[0][:, 1]
            b = ledger(
                p[:, :1], start, len(p), fee, t[:, None], np.arange(len(p)), whole
            )
            np.testing.assert_allclose(a, b, rtol=1e-10)
    for window in (63, 126, 252):
        w = parity(p[-window:])
        assert np.isclose(sum(w), 1) and min(w) > 0
    for factory in (rules, adjusted, policies):
        whole = dict(factory(df, lag))
        prefix = dict(factory(df.iloc[:1901], lag.iloc[:1901]))
        assert whole.keys() == prefix.keys()
        for k, r in prefix.items():
            if isinstance(r, tuple):
                np.testing.assert_allclose(r[0], whole[k][0][:1901])
                assert r[0].min() >= 0 and r[0].sum(axis=1).max() <= 1 + 1e-10
            else:
                assert np.isclose(sum(f for _, f, _ in r), 1.0)
                for (_, _, signal), (_, _, full) in zip(r, whole[k], strict=True):
                    np.testing.assert_allclose(signal, full[:1901])
                    assert full.min() >= 0 and full.max() <= 1 + 1e-10
    print("Ledger, parity, weights and prefix checks passed.")


if __name__ == "__main__":
    main()
