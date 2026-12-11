import type { GenUIComponentType, RoleId } from './genui-hydrator';

export type ScenarioRequestLine = {
  requestId: string;
  categoryId: string;
  amount: number;
};

export type ComponentScenario = {
  id: string;
  kind: 'investment' | 'forecast' | 'package' | 'schedule' | 'work-item' | 'resources';
  title: string;
  roleId: RoleId;
  sourceIds?: string[];
  requestLines?: ScenarioRequestLine[];
  categoryId?: string;
  fundingTransfers?: Array<{ fromCategoryId: string; toCategoryId: string; amount: number }>;
  spend?: number;
  costPerOutcome?: number;
  otherOutcomes?: number;
  projectedOutcomes?: number;
  outcomeGap?: number;
  packageId?: string;
  extraVipPasses?: number;
  featuredPushSwap?: boolean;
  stageMention?: boolean;
  workItemId?: string;
  resolutionOptionId?: string;
  startDate?: string;
  resolutionDays?: number;
  testingDays?: number;
  incrementalCost?: number;
  predictedCompletion?: string;
  daysSavedOrAdded?: number;
  deadlineBuffer?: number;
  remainingDepartmentFunds?: number;
  recipients?: string[];
};

export type ComponentScenarioDraft = Omit<ComponentScenario, 'id'>;
export type ComponentNavigate = (
  target: GenUIComponentType,
  scenario: ComponentScenarioDraft,
) => void;
