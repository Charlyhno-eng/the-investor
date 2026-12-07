import type { Point } from "../../lib/types";
import { predict } from "./model";

self.onmessage = ({
  data,
}: MessageEvent<{ points: Point[]; crypto: boolean }>) => {
  try {
    self.postMessage({ model: predict(data.points, data.crypto) });
  } catch (error) {
    self.postMessage({ error: (error as Error).message });
  }
};
