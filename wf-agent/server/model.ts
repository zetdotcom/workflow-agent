export const stages = ["Draft", "To Do", "In Progress", "Done"] as const;
export const stageFolders = ["1.draft", "2.todo", "3.in-progress", "4.done"] as const;
export type Stage = typeof stages[number];

export interface Document {
  label: string;
  markdown: string;
  revision?: string;
}

export interface TicketComment {
  id: string;
  section: number;
  heading: string;
  revision: string;
  text: string;
}

export function commentSections(markdown: string) {
  const sections = [{ line: 0, heading: "Document" }];
  let fence = "";
  markdown.split("\n").forEach((line, index) => {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = "";
      return;
    }
    const heading = !fence && /^ {0,3}#{1,6}[ \t]+(.+?)\s*$/.exec(line);
    if (heading) sections.push({ line: index + 1, heading: heading[1].replace(/[ \t]+#+$/, "") });
  });
  return sections;
}

export interface Ticket {
  id: string;
  title: string;
  stage: Stage;
  goal: string;
  scope: string;
  criteria: string;
  documents: Document[];
  planNeedsUpdate?: boolean;
  runState?: string;
  readyToPublish?: boolean;
}

export interface Change {
  id: string;
  title: string;
  goal: string;
  stage: Stage;
  tickets: Ticket[];
}

export interface ArchivedChange {
  folder: string;
  id: string;
  title: string;
  date: string;
  outcome: string;
  summary: string;
}

export interface Board {
  repository: string;
  repositoryPath: string;
  changes: Change[];
  archive: ArchivedChange[];
}

export function contextPath(change: Change, ticket?: Ticket) {
  const base = ".workflow/changes/" + change.id;
  return ticket ? [base, stageFolders[stages.indexOf(ticket.stage)], ticket.id, "TICKET.md"].join("/") : base + "/CONTEXT.md";
}
