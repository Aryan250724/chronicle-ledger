import type {
  CoverageAudit,
  Insight,
  NextYearPlan,
  PlanAction,
} from '../types';

export function buildNextYearPlan(params: {
  readonly coverage: CoverageAudit;
  readonly insights: readonly Insight[];
  readonly revision: number;
}): NextYearPlan {
  const { coverage, insights, revision } = params;
  const actions: PlanAction[] = [];
  const droppedDueToChallenges: string[] = [];

  if (coverage.isThin) {
    return {
      generatedFromRevision: revision,
      evidenceStrength: 'thin',
      summary: `Plan is exploratory only because data coverage is thin (${coverage.totalRecords} records, ${coverage.distinctMonths.length} month(s), ${coverage.sourceKinds.length} source kind(s)). Start by building a 90-day baseline before locking annual goals.`,
      actions: [
        {
          id: 'plan-exp-baseline-journal',
          bucket: 'experiment',
          title: 'Log a 2-minute weekly energy check-in',
          targetWindow: 'Q1',
          measurableTarget: 'Capture at least 12 dated entries (energy 1–5) across 3 consecutive months.',
          exploratoryOnly: true,
          linkedInsightIds: insights.map((i) => i.id),
          citations: insights.flatMap((i) => i.citations).slice(0, 2),
        },
        {
          id: 'plan-exp-second-source',
          bucket: 'guardrail',
          title: 'Pair calendar or expense exports with notes',
          targetWindow: 'Monthly',
          measurableTarget: 'Export 1 calendar (.ics) or expense (.csv) file at the end of each month.',
          exploratoryOnly: true,
          linkedInsightIds: insights.map((i) => i.id),
          citations: [],
        },
      ],
      droppedDueToChallenges,
    };
  }

  for (const insight of insights) {
    if (insight.lifecycle === 'disputed') {
      droppedDueToChallenges.push(
        `Skipped action linked to disputed insight "${insight.title}".`,
      );
      continue;
    }

    const exploratory = insight.evidenceStrength === 'thin';
    const citeSlice = insight.citations.slice(0, 3);

    if (insight.id === 'ins-pattern-drain-peaks') {
      const reshapedNote = insight.lifecycle === 'reshaped' ? ' (refined per your challenge)' : '';
      actions.push({
        id: 'plan-stop-marathon-syncs',
        bucket: 'stop',
        title: `Cap back-to-back alignment meetings${reshapedNote}`,
        targetWindow: 'Q1',
        measurableTarget: 'Keep recurring syncs ≤ 10 hours/week and insert 15-min buffers after 90-min calls.',
        exploratoryOnly: exploratory,
        linkedInsightIds: [insight.id],
        citations: citeSlice,
      });
    } else if (insight.id === 'ins-pattern-fatigue-spend') {
      actions.push({
        id: 'plan-guardrail-spend-trigger',
        bucket: 'guardrail',
        title: 'Use late-night delivery/rideshare as a burnout early-warning trigger',
        targetWindow: 'Monthly',
        measurableTarget: 'If delivery + rideshare exceeds 2 entries in a week, decline optional meetings the next week.',
        exploratoryOnly: exploratory,
        linkedInsightIds: [insight.id],
        citations: citeSlice,
      });
    } else if (insight.category === 'turning_point') {
      actions.push({
        id: 'plan-keep-single-track',
        bucket: 'keep',
        title: 'Protect single-track ownership & morning deep-work blocks',
        targetWindow: 'Q1',
        measurableTarget: 'Hold at least 3 meeting-free morning blocks/week and cap active major initiatives at 1.',
        exploratoryOnly: exploratory,
        linkedInsightIds: [insight.id],
        citations: citeSlice,
      });
    } else if (insight.category === 'blind_spot') {
      actions.push({
        id: 'plan-exp-recovery-anchor',
        bucket: 'experiment',
        title: 'Schedule visible recovery anchors & track them in retros',
        targetWindow: 'Q2',
        measurableTarget: 'Book 2 screen-free outdoor/reading blocks per month and note energy delta the following Monday.',
        exploratoryOnly: exploratory,
        linkedInsightIds: [insight.id],
        citations: citeSlice,
      });
    } else {
      actions.push({
        id: `plan-exp-${insight.id}`,
        bucket: 'experiment',
        title: `Run a 4-week review tied to "${insight.title}"`,
        targetWindow: 'Q2',
        measurableTarget: 'Document 4 weekly check-ins before making permanent workflow changes.',
        exploratoryOnly: exploratory,
        linkedInsightIds: [insight.id],
        citations: citeSlice,
      });
    }
  }

  const activeCount = insights.filter((i) => i.lifecycle !== 'disputed').length;
  const summary = `Grounded in ${activeCount} active insight${activeCount === 1 ? '' : 's'} (${coverage.evidenceStrength} evidence across ${coverage.distinctMonths.length} months)${droppedDueToChallenges.length > 0 ? `, with ${droppedDueToChallenges.length} goal(s) removed after your challenges` : ''}.`;

  return {
    generatedFromRevision: revision,
    evidenceStrength: coverage.evidenceStrength,
    summary,
    actions,
    droppedDueToChallenges,
  };
}
