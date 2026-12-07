import { useState } from "react";
import { TabList, TabPanel } from "../../components/Tabs";
import type { Asset } from "../../lib/types";
import { Sp500Simulation } from "./Sp500Simulation";
import { ValidationPanel } from "./ValidationPanel";

export function Sp500Workspace({ assets }: { assets: Asset[] }) {
  const [tab, setTab] = useState("history");
  const sp500 = assets.filter((a) => a.id === "yf-psp5.pa");
  const revision = JSON.stringify(
    sp500.map((a) => [
      a.id,
      a.data_revision,
      a.last_date,
      a.last_value,
      a.points,
    ]),
  );
  return (
    <section className="portfolio-panel strategy-built-in-workspace">
      <TabList
        id="sp500"
        label="Vues de la stratégie S&P 500"
        value={tab}
        onChange={setTab}
        tabs={[
          ["history", "Validation historique", "regression"],
          ["random", "Simulation aléatoire", "prediction"],
        ]}
      />
      <TabPanel id="sp500" value="history" hidden={tab !== "history"}>
        <ValidationPanel
          prominentHeading
          mode="psp5_downside"
          holdings={JSON.stringify(
            sp500.map((a) => ({ asset_id: a.id, quantity: 1 })),
          )}
          dataRevision={revision}
        />
      </TabPanel>
      <TabPanel id="sp500" value="random" hidden={tab !== "random"}>
        <Sp500Simulation />
      </TabPanel>
    </section>
  );
}
