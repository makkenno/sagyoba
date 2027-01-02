import { createContext } from "react";
import type { RequestedLine } from "../../model/studio-tools/use-line-request";

/** 検索の結果から見せる行。なければ undefined。 */
export const RequestedLineContext = createContext<RequestedLine | undefined>(undefined);
