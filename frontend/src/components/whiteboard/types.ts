/** Whiteboard element model. Mirrors boards/canvas_api.py (`data` is free-form JSON there). */

export type Kind = "stroke" | "text" | "sticky" | "comment" | "poll" | "shape" | "connector" | "diagram";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export type PenTool = "pen" | "marker" | "highlighter";
export type Tool = "select" | "hand" | PenTool | "eraser" | "connector";
export type Dash = "solid" | "dashed" | "dotted";
export type Port = "n" | "e" | "s" | "w";
export type Route = "straight" | "orthogonal" | "curved";
export type Arrow = "none" | "arrow" | "open" | "diamond" | "circle";
export type Align = "left" | "center" | "right";

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  color: string;
  align: Align;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
}

export interface StrokeData extends Box {
  tool: PenTool;
  color: string;
  size: number;
  /** [x, y, pressure] in the stroke's original space (0..ow, 0..oh); scaled to w x h when drawn. */
  points: number[][];
  ow: number;
  oh: number;
}

export interface TextData extends Box, TextStyle {
  html: string;
  /** sticky notes only */
  fill?: string;
}

export interface Reply {
  id: string;
  author: string;
  text: string;
  at: string;
}

export interface CommentData extends Point {
  text: string;
  resolved?: boolean;
  /** written by the server only (POST .../replies) */
  replies?: Reply[];
}

export interface PollOption {
  id: string;
  text: string;
}

export interface PollData extends Box {
  question: string;
  options: PollOption[];
  multiple: boolean;
  closed?: boolean;
}

export interface ShapeData extends Box, TextStyle {
  shape: string;
  text: string;
  fill: string;
  stroke: string;
  strokeWidth: number;
  dash: Dash;
  opacity: number;
}

export interface End extends Point {
  /** attached element id; x/y is then only the last known position */
  id?: string;
  port?: Port;
}

export interface ConnectorData {
  from: End;
  to: End;
  route: Route;
  stroke: string;
  strokeWidth: number;
  dash: Dash;
  startArrow: Arrow;
  endArrow: Arrow;
  label: string;
}

export interface DiagramData extends Box {
  xml: string;
  /** data:image/svg+xml preview exported by draw.io */
  svg: string;
}

export interface PollSummary {
  counts: Record<string, number>;
  total: number;
  mine: string[];
}

interface Base<K extends Kind, D> {
  id: string;
  kind: K;
  data: D;
  z: number;
  rev?: number;
  author?: string;
  poll?: PollSummary | null;
}

export type StrokeEl = Base<"stroke", StrokeData>;
export type TextEl = Base<"text", TextData>;
export type StickyEl = Base<"sticky", TextData>;
export type CommentEl = Base<"comment", CommentData>;
export type PollEl = Base<"poll", PollData>;
export type ShapeEl = Base<"shape", ShapeData>;
export type ConnectorEl = Base<"connector", ConnectorData>;
export type DiagramEl = Base<"diagram", DiagramData>;

export type El = StrokeEl | TextEl | StickyEl | CommentEl | PollEl | ShapeEl | ConnectorEl | DiagramEl;
export type BoxEl = Exclude<El, CommentEl | ConnectorEl>;

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}
