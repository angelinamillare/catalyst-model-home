import type { ComponentType } from 'react';
import type { GenUIComponentType, RoleId } from '@/lib/genui-hydrator';
import { StatusAttention } from './StatusAttention';
import { PerformanceMonitor } from './PerformanceMonitor';
import { AllocationExplorer } from './AllocationExplorer';
import { PeopleFinder } from './PeopleFinder';
export { PeopleFinder } from './PeopleFinder';
export type { PeopleFinderProps } from './PeopleFinder';
import {
  ActionComposer,
  DocumentWorkspace,
  GovernancePathway,
  OutcomeForecaster,
  PackageConfigurator,
  ResourceExplorer,
  ScenarioBuilder,
  SchedulePlanner,
  WorkflowTracker,
} from './Remaining';
export {
  ActionComposer,
  DocumentWorkspace,
  GovernancePathway,
  OutcomeForecaster,
  PackageConfigurator,
  ResourceExplorer,
  ScenarioBuilder,
  SchedulePlanner,
  WorkflowTracker,
} from './Remaining';
export type {
  ActionComposerProps,
  DocumentWorkspaceProps,
  GovernancePathwayProps,
  OutcomeForecasterProps,
  PackageConfiguratorProps,
  ResourceExplorerProps,
  ScenarioBuilderProps,
  SchedulePlannerProps,
  WorkflowTrackerProps,
} from './Remaining';

export interface RegistryEntry {
  id: GenUIComponentType;
  num: string;
  name: string;
  category: 'understand' | 'explore' | 'execute';
  component: ComponentType<{ roleId?: RoleId } & Record<string, unknown>>;
}

const register = (
  id: GenUIComponentType,
  num: string,
  name: string,
  category: RegistryEntry['category'],
  component: ComponentType<any>,
): RegistryEntry => ({ id, num, name, category, component: component as RegistryEntry['component'] });

export const GENUI_REGISTRY: Record<GenUIComponentType, RegistryEntry> = {
  StatusAttention: register('StatusAttention', '01', 'Status & Attention', 'understand', StatusAttention),
  PerformanceMonitor: register('PerformanceMonitor', '02', 'Performance Monitor', 'understand', PerformanceMonitor),
  AllocationExplorer: register('AllocationExplorer', '03', 'Allocation Explorer', 'understand', AllocationExplorer),
  ScenarioBuilder: register('ScenarioBuilder', '04', 'Scenario Builder', 'explore', ScenarioBuilder),
  OutcomeForecaster: register('OutcomeForecaster', '05', 'Outcome Forecaster', 'explore', OutcomeForecaster),
  PackageConfigurator: register('PackageConfigurator', '06', 'Package Configurator', 'explore', PackageConfigurator),
  SchedulePlanner: register('SchedulePlanner', '07', 'Schedule Planner', 'explore', SchedulePlanner),
  GovernancePathway: register('GovernancePathway', '08', 'Governance Pathway', 'explore', GovernancePathway),
  WorkflowTracker: register('WorkflowTracker', '09', 'Workflow Tracker', 'execute', WorkflowTracker),
  ResourceExplorer: register('ResourceExplorer', '10', 'Resource Explorer', 'execute', ResourceExplorer),
  DocumentWorkspace: register('DocumentWorkspace', '11', 'Document Workspace', 'execute', DocumentWorkspace),
  PeopleFinder: register('PeopleFinder', '12', 'People Finder', 'execute', PeopleFinder),
  ActionComposer: register('ActionComposer', '13', 'Action Composer', 'execute', ActionComposer),
};

export function isBuiltComponent(id: string): id is GenUIComponentType {
  return id in GENUI_REGISTRY;
}
