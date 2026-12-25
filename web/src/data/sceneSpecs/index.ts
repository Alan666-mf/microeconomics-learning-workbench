import type { GenericSceneSpec } from "@/types/scene";
import { ppfSpec } from "./ch01";
import {
  cobwebSpec,
  marketEquilibriumSpec,
  priceControlSpec
} from "./ch02";
import {
  consumerSurplusSpec,
  giffenGoodSpec,
  incomeSubstitutionSpec,
  marginalUtilitySpec,
  priceConsumptionCurveSpec
} from "./ch03";
import {
  isoquantSpec,
  productionStagesSpec,
  returnsToScaleSpec
} from "./ch04";
import { longRunCostsSpec, shortRunCostsSpec } from "./ch05";
import {
  longRunEntryExitSpec,
  perfectCompetitionSpec,
  shortRunSupplySpec
} from "./ch06";
import {
  cournotSpec,
  monopolisticCompetitionSpec,
  priceDiscriminationSpec
} from "./ch07";
import { factorMarketSpec, lorenzGiniSpec } from "./ch08";
import { edgeworthSpec } from "./ch09";
import { mixedStrategySpec, payoffMatrixSpec } from "./ch10";
import {
  externalitySpec,
  positiveExternalitySpec,
  publicGoodsSpec
} from "./ch11";

export const genericSceneSpecs: GenericSceneSpec[] = [
  ppfSpec,
  marketEquilibriumSpec,
  priceControlSpec,
  cobwebSpec,
  incomeSubstitutionSpec,
  priceConsumptionCurveSpec,
  marginalUtilitySpec,
  consumerSurplusSpec,
  giffenGoodSpec,
  productionStagesSpec,
  isoquantSpec,
  returnsToScaleSpec,
  shortRunCostsSpec,
  longRunCostsSpec,
  perfectCompetitionSpec,
  shortRunSupplySpec,
  longRunEntryExitSpec,
  priceDiscriminationSpec,
  monopolisticCompetitionSpec,
  cournotSpec,
  factorMarketSpec,
  lorenzGiniSpec,
  edgeworthSpec,
  payoffMatrixSpec,
  mixedStrategySpec,
  externalitySpec,
  publicGoodsSpec,
  positiveExternalitySpec
];

export const genericSceneSpecById = new Map(
  genericSceneSpecs.map((spec) => [spec.id, spec] as const)
);

export function getGenericSceneSpec(sceneId: string): GenericSceneSpec {
  const spec = genericSceneSpecById.get(sceneId);
  if (!spec) {
    throw new Error(`Unknown generic scene: ${sceneId}`);
  }
  return spec;
}
