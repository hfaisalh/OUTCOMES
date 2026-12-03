/**
 * requests.ts
 *
 * What it does: the one function that applies a request about projects and partners, and removing a partner.
 * Who calls it: the rest of the app, through projects.ts, which offers everything here.
 * Depends on: the files it imports. Pure functions: no database, no screen.
 */

import type { FrameworkTemplate } from "../02-project-rules/categories.js";
import { DEFAULT_GRACE_DAYS } from "../05-outcomes/outcomes.js";
import type { AllocOptions, Outcome, Policy } from "../05-outcomes/outcomes.js";
import { ORG_WORDS, possibleMatch } from "../33-look-alike/look-alike.js";
import { applyClusterAction, clusterStateOf } from "./clusters.js";
import { assignCrmName, partnersForGift, removeGiftProject, saveGiftProject } from "./gift-projects.js";
import type { GiftProject } from "./gift-projects.js";
import { clean, same } from "./model.js";
import type { BeneficiaryType, Node, Project } from "./model.js";
import { partnerAccepts, savePartner } from "./partner-profile.js";
import { addBeneficiaries, addNode, addType, removeNode, removeType, setNodeField } from "./places.js";
import { assignRefs, setGroup, setPlace, setRef } from "./placing.js";
import { addLevel, moveLevel, removeLevel } from "./structure.js";

// ---- Doing it from a request ----

export interface ProjectState {
  projects: Project[];
  nodes: Node[];
  outcomes: Outcome[];
  partnerTypes: string[]; // the organisation's own list of partner types
  partnerFields: string[]; // the organisation's own extra profile fields, by label
  giftProjects: GiftProject[]; // the projects donors choose, and the partners that deliver them (DECISIONS 76)
}

export const PROJECT_ACTIONS = ["cluster-level-add", "cluster-level-rename", "cluster-level-remove", "cluster-add", "cluster-set", "cluster-remove", "remove-partner", "set-place", "set-group", "set-ref", "assign-refs", "save-gift-project", "remove-gift-project", "assign-crm-name", "save-partner", "add-partner-type", "add-partner-field", "remove-partner-field", "add-level", "move-level", "remove-level", "add-type", "remove-type", "add-node", "remove-node", "set-field", "add-beneficiaries"];
export const MAX_RECORDS = 5000;

/**
 * Rule (DECISIONS 104): removing a partner. It is refused while beneficiaries belong to it, unless the person says to remove them too, and then only when
 * none of them has a gift allocated (`allocatedIds` are the outcomes that do). Its structure (places and groups) goes with it. It is taken off any project
 * a donor can choose, which keeps its other partners. Nothing else is touched, and the partner's gifts are not lost, since gifts belong to outcomes.
 */
export function removePartner(s: ProjectState, projectId: string, withBeneficiaries: boolean, allocatedIds: Set<string>): { state: ProjectState; error?: string; removed?: number } {
  if (!s.projects.some((p) => p.id === projectId)) return { state: s, error: "That partner was not found." };
  const own = s.outcomes.filter((o) => o.projectId === projectId);
  if (own.length > 0 && !withBeneficiaries) return { state: s, error: `${own.length} beneficiar${own.length === 1 ? "y belongs" : "ies belong"} to this partner. Remove them first, or remove the partner together with them.` };
  const held = own.filter((o) => allocatedIds.has(o.id)).length;
  if (held > 0) return { state: s, error: `${held} of its beneficiaries have gifts allocated, so they cannot be removed. Release those gifts first.` };
  return {
    state: {
      ...s,
      projects: s.projects.filter((p) => p.id !== projectId),
      nodes: s.nodes.filter((n) => n.projectId !== projectId),
      outcomes: s.outcomes.filter((o) => o.projectId !== projectId),
      giftProjects: s.giftProjects.map((g) => ({ ...g, partnerIds: g.partnerIds.filter((id) => id !== projectId) })),
    },
    removed: own.length,
  };
}

/**
 * Rule: one place where a request from the screen becomes a change, so the server and the demo behave the same. Returns nothing when the
 * action is not a project action. Text is cut to a sensible length, and the number of places or beneficiaries is capped.
 */
export function applyProjectAction(s: ProjectState, fw: FrameworkTemplate[], body: Record<string, unknown>, today = "", allocatedIds: Set<string> = new Set(), clusterHeld: (giftProjectId: string, clusterId: string) => number = () => 0): { state: ProjectState; warning?: string; error?: string } | undefined {
  const action = typeof body["action"] === "string" ? body["action"] : "";
  if (!PROJECT_ACTIONS.includes(action)) return undefined;
  const str = (k: string, max = 100): string => (typeof body[k] === "string" ? (body[k] as string).slice(0, max) : "");
  const strings = (k: string): string[] => (Array.isArray(body[k]) ? (body[k] as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 50) : []);
  const done = (state: ProjectState, warning?: string) => ({ state, ...(warning ? { warning } : {}) });
  const fail = (error: string) => ({ state: s, error });
  // Clusters of a project (DECISIONS 158): the same pure rule for the server and the demo. Nothing is allocated in a cluster yet, so none holds beneficiaries.
  if (action.startsWith("cluster-")) {
    const id = str("giftProjectId");
    const gp = s.giftProjects.find((g) => g.id === id);
    if (!gp) return fail("That project was not found.");
    const r = applyClusterAction(clusterStateOf(gp.levels, gp.clusters), body, (clusterId) => clusterHeld(id, clusterId), gp.partnerIds);
    if (r === null) return undefined;
    if ("error" in r) return fail(r.error);
    return done({ ...s, giftProjects: s.giftProjects.map((g) => (g.id === id ? { ...g, levels: undefined, ...(r.value.clusters.length ? { clusters: r.value.clusters } : { clusters: undefined }) } : g)) });
  }
  switch (action) {
    case "remove-partner": {
      const r = removePartner(s, str("projectId"), body["withBeneficiaries"] === true, allocatedIds);
      return r.error ? fail(r.error) : done(r.state);
    }
    case "set-place": {
      const r = setPlace(s.outcomes, s.projects, s.nodes, str("outcomeId"), str("nodeId"));
      return r.error ? fail(r.error) : done({ ...s, outcomes: r.value });
    }
    case "set-group": {
      const r = setGroup(s.outcomes, s.projects, s.nodes, str("outcomeId"), str("levelId"), str("groupId"));
      return r.error ? fail(r.error) : done({ ...s, outcomes: r.value });
    }
    case "set-ref": {
      const r = setRef(s.outcomes, str("outcomeId"), str("ref", 40));
      return r.error ? fail(r.error) : done({ ...s, outcomes: r.value });
    }
    case "assign-refs": {
      const r = assignRefs(s.outcomes, str("projectId"), str("prefix", 20), Number(body["start"] ?? 1));
      return r.error ? fail(r.error) : done({ ...s, outcomes: r.value });
    }
    case "save-gift-project": {
      // Rule (DECISIONS 461): a new or renamed project whose name looks like another is asked about first. "It is a different one" (allowSimilar) saves it.
      const ask = body["allowSimilar"] === true ? "" : possibleMatch("project", String(((body["profile"] ?? {}) as Record<string, unknown>)["name"] ?? ""), s.giftProjects, str("giftProjectId"));
      if (ask !== "") return fail(ask);
      const r = saveGiftProject(s.giftProjects, s.projects, (body["profile"] ?? {}) as Record<string, unknown>, str("giftProjectId"));
      return r.error ? fail(r.error) : done({ ...s, giftProjects: r.value });
    }
    case "remove-gift-project":
      return done({ ...s, giftProjects: removeGiftProject(s.giftProjects, str("giftProjectId")) });
    case "assign-crm-name": {
      const r = assignCrmName(s.giftProjects, str("name", 200), str("giftProjectId"));
      return r.error ? fail(r.error) : done({ ...s, giftProjects: r.value });
    }
    case "save-partner": {
      // Rule (DECISIONS 461): the same question for a partner. Words most organisations carry (Foundation, Trust) do not tell two partners apart.
      const ask = body["allowSimilar"] === true ? "" : possibleMatch("partner", String(((body["profile"] ?? {}) as Record<string, unknown>)["name"] ?? ""), s.projects, str("projectId"), ORG_WORDS);
      if (ask !== "") return fail(ask);
      const r = savePartner(s, (body["profile"] ?? {}) as Record<string, unknown>, str("projectId"), str("copyFrom"), today);
      return r.error ? fail(r.error) : done(r.value);
    }
    case "add-partner-type": {
      const t = clean(str("name", 60));
      if (t === "") return fail("Give the type a name.");
      return s.partnerTypes.some((x) => same(x, t)) ? fail(`There is already a type called "${t}".`) : done({ ...s, partnerTypes: [...s.partnerTypes, t] });
    }
    case "add-partner-field": {
      const f = clean(str("name", 60));
      if (f === "") return fail("Give the field a name.");
      return s.partnerFields.some((x) => same(x, f)) ? fail(`There is already a field called "${f}".`) : done({ ...s, partnerFields: [...s.partnerFields, f] });
    }
    case "remove-partner-field": {
      const f = str("name", 60);
      return done({ ...s, partnerFields: s.partnerFields.filter((x) => x !== f), projects: s.projects.map((p) => { const { [f]: _gone, ...rest } = p.custom ?? {}; return p.custom ? { ...p, custom: rest } : p; }) });
    }
    case "add-level": {
      const r = addLevel(s.projects, str("projectId"), str("name", 60), str("parentId"));
      return r.error ? fail(r.error) : done({ ...s, projects: r.value });
    }
    case "move-level": {
      const r = moveLevel(s.projects, s.nodes, str("projectId"), str("levelId"), str("parentId"));
      return r.error ? fail(r.error) : done({ ...s, projects: r.value });
    }
    case "remove-level": {
      const r = removeLevel(s.projects, s.nodes, str("projectId"), str("levelId"));
      return r.error ? fail(r.error) : done({ ...s, projects: r.value });
    }
    case "add-type": {
      const r = addType(s.projects, str("projectId"), { name: str("name", 60), levelId: str("levelId"), frameworkId: str("frameworkId"), groupingIds: strings("groupingIds") }, fw);
      return r.error ? fail(r.error) : done({ ...s, projects: r.value }, r.warning);
    }
    case "remove-type": {
      const r = removeType(s.projects, s.outcomes, str("projectId"), str("typeId"));
      return r.error ? fail(r.error) : done({ ...s, projects: r.value });
    }
    case "add-node": {
      const project = s.projects.find((p) => p.id === str("projectId"));
      if (!project) return fail("That partner was not found.");
      const field = str("field", 60);
      const r = addNode(s.nodes, s.projects, project.id, str("levelId"), str("parentId"), str("name"), field !== "" ? { [field]: str("fieldValue", 200) } : {});
      if (r.error) return fail(r.error);
      return r.value.length > MAX_RECORDS ? fail(`There can be at most ${MAX_RECORDS} locations.`) : done({ ...s, nodes: r.value });
    }
    case "remove-node": {
      const r = removeNode(s.nodes, s.outcomes, str("nodeId"));
      return r.error ? fail(r.error) : done({ ...s, nodes: r.value });
    }
    case "set-field":
      return s.nodes.some((x) => x.id === str("nodeId")) ? done({ ...s, nodes: setNodeField(s.nodes, str("nodeId"), str("key", 60), str("value", 200)) }) : fail("That location was not found.");
    default: {
      // Rule (DECISIONS 72): with no type chosen, the name is the kind. A kind of that name is used if the partner has one, otherwise it is made, sponsored
      // as chosen and belonging to no level. So the first beneficiaries need only a name, a number and how they are sponsored.
      let projects = s.projects;
      let typeId = str("typeId");
      let warning: string | undefined;
      if (typeId === "") {
        const project = projects.find((x) => x.id === str("projectId"));
        const kind = clean(str("name"));
        if (!project) return fail("That partner was not found.");
        if (kind === "") return fail("Give the beneficiaries a name, for example Orphan.");
        const have = project.types.find((t) => same(t.name, kind));
        if (have && str("frameworkId") !== "" && have.frameworkId !== str("frameworkId")) return fail(`"${have.name}" is already a kind of beneficiary with a different way of being sponsored. Choose it from the list, or give these another name.`);
        if (have) typeId = have.id;
        else {
          const made = addType(projects, project.id, { name: kind, levelId: "", frameworkId: str("frameworkId") }, fw);
          if (made.error) return fail(made.error);
          projects = made.value;
          warning = made.warning;
          typeId = (projects.find((x) => x.id === project.id)?.types.find((t) => same(t.name, kind)) as BeneficiaryType).id;
        }
      }
      const r = addBeneficiaries(s.outcomes, projects, s.nodes, { projectId: str("projectId"), nodeId: str("nodeId"), typeId, name: str("name"), count: Number(body["count"] ?? 1), groupIds: strings("groupIds") });
      if (r.error) return fail(r.error);
      return r.value.length > MAX_RECORDS ? fail(`There can be at most ${MAX_RECORDS} beneficiaries.`) : done({ ...s, projects, outcomes: r.value }, warning);
    }
  }
}

// The options automatic allocation needs from the setup: how long a plan that stops paying keeps its place, and how a gift's project name finds its project.
export const allocOptions = (projects: Project[], graceDays: number | undefined, today: string, requireRef = false, giftProjects: GiftProject[] = []): AllocOptions & { policy: Policy } => ({
  requireRef,
  policy: { today, graceDays: graceDays ?? DEFAULT_GRACE_DAYS },
  projectIdsFor: (name) => partnersForGift(giftProjects, projects, name).map((p) => p.id),
  partnerOk: (projectId, itemId) => partnerAccepts(projects, projectId, itemId, today),
});
