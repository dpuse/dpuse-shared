// ── DPUse Framework
import type { PresentationCartesianTypeId, PresentationPolarTypeId, PresentationRangeTypeId } from '@/component/presentation';
import type { PresentationView, PresentationVisualContentConfig } from '@/component/presentation';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Visualiser ─ A visualiser tool implements one interface for each kind of visual it draws, so a caller asks for the
// kind it needs and any tool that draws it will do. Every kind is drawn by a method of the same shape. The options may
// be left out unless one of them is required, such as a chart's type. A visual with no options takes 'never'.
export type RenderVisual<Data, Options, View extends VisualiserView = VisualiserView> =
    Partial<Options> extends Options
        ? (data: Data, renderTo: HTMLElement, options?: Options, callback?: () => void) => Promise<View>
        : (data: Data, renderTo: HTMLElement, options: Options, callback?: () => void) => Promise<View>;

// What a visualiser hands back for each visual it draws.
export interface VisualiserView extends PresentationView {
    destroy: () => void; // Frees what the visual holds, such as a WebGL context, of which browsers allow only about 16 per page.
}

// A visualiser whose visuals follow one colour mode, set once for all of them, those already drawn included.
export interface ThemedVisualiserInterface {
    setColorMode: (colorModeId: string) => void;
}

// A visualiser that also draws a visual from its library's own options, which no other visualiser can read.
export interface VendorOptionsVisualiserInterface {
    render: RenderVisual<Record<string, unknown>, never>;
}

// The colour mode a visual is drawn for, by a visualiser that takes it with each visual.
export type VisualiserColorModeId = 'dark' | 'light';

// ── Bar Chart ─ A bar for each series in each category.
export interface BarChartVisualiserInterface {
    renderBarChart: RenderVisual<BarChartData, never>;
}

export interface BarChartData {
    categories: string[];
    series: BarChartSeries[];
}

export interface BarChartSeries {
    name: string;
    values: number[];
}

// ── Cartesian Chart ─ Measures against a dimension, as lines, areas, columns or bars.
export interface CartesianChartVisualiserInterface {
    renderCartesianChart: RenderVisual<PresentationVisualContentConfig, CartesianChartOptions>;
}

export interface CartesianChartOptions {
    typeId: PresentationCartesianTypeId;
}

// ── Chord Diagram ─ Nodes round a circle, joined by bands as wide as the value that flows between them.
export interface ChordDiagramVisualiserInterface {
    renderChordDiagram: RenderVisual<ChordDiagramData, ChordDiagramOptions>;
}

export interface ChordDiagramData {
    links: ChordDiagramLink[];
    nodes: ChordDiagramNode[];
}

export interface ChordDiagramLink {
    source: string;
    target: string;
    value: number;
}

export interface ChordDiagramNode {
    id: string;
    label: string;
}

export interface ChordDiagramOptions {
    colorModeId?: VisualiserColorModeId;
    nodeWidth?: number;
    padAngle?: number;
}

// ── ERD Diagram ─ Entities as boxes, joined by their relationships.
export interface ErdDiagramVisualiserInterface {
    renderErdDiagram: RenderVisual<ErdDiagramData, ErdDiagramOptions>;
}

export interface ErdDiagramData {
    edges: ErdDiagramEdge[];
    nodes: ErdDiagramNode[];
}

export interface ErdDiagramEdge {
    source: string;
    target: string;
}

export interface ErdDiagramNode {
    id: string;
    label: string;
    typeId: ErdDiagramNodeTypeId;
}

export type ErdDiagramNodeTypeId = 'external' | 'local' | 'optional';

export interface ErdDiagramOptions {
    cornerRadius?: number;
    edgeColor?: string;
    nodeColors?: Record<ErdDiagramNodeTypeId, ErdDiagramNodeStyle>;
    nodeHeight?: number;
    nodeWidth?: number;
    orderConstraints?: { left: string; right: string }[];
    padding?: number;
    selfEdgeSize?: number;
}

export interface ErdDiagramNodeStyle {
    fill: string;
    stroke: string;
    strokeDasharray?: string;
}

// ── Network Diagram ─ Nodes joined by links. A visualiser ignores a node field or an option it does not support. A
// caller that needs more than the common view asks for the view it needs, and so for a visualiser that returns it.
export interface NetworkDiagramVisualiserInterface<View extends VisualiserView = VisualiserView> {
    renderNetworkDiagram: RenderVisual<NetworkDiagramData, NetworkDiagramOptions, View>;
}

// A network diagram the caller can lay out, change and zoom after it is drawn.
export interface InteractiveNetworkDiagramView extends VisualiserView {
    fitView: () => void; // Zooms and centres so that every node and label is in view.
    triggerAutoLayout: () => void;
    update: (data: NetworkDiagramData) => void; // Changes the diagram to new data in place, moving and fading what differs.
    zoomBy: (factor: number) => void; // Zooms in for a factor above 1, out for one below. The whole diagram stays in view while it fits, placed as a fitted one is; a larger one zooms about the middle of the container.
}

export interface NetworkDiagramData {
    links: NetworkDiagramLink[];
    nodes: NetworkDiagramNode[];
}

export interface NetworkDiagramLink {
    source: string;
    target: string;
}

export interface NetworkDiagramNode {
    id: string;
    accessibleLabel?: string; // What screen readers call the node, in place of its label, such as 'Open Sales' for a node a click opens.
    badge?: NetworkDiagramBadgeId; // A small disc on the node's upper right, in the action colours, that shows what a click does. It is part of the node, so a click on it is a click on the node.
    discColor?: string; // The disc behind this node's icon, in place of the diagram's, to set one node apart, such as the top one. Any CSS colour. It dims a little under the pointer, and the selected colour still replaces it.
    color?: string; // The node's colour, in place of its level's: its ring when it has an icon, or else the whole node. Any CSS colour.
    icon?: string; // SVG markup drawn inside the node, on a plain disc ringed in its level's colour. Every icon and its disc are one size, whatever the level. It must declare 'xmlns', because it is shown as an image.
    isAction?: boolean; // Draws the node as something to do, not a thing: a pale disc with a coloured ring, unlike any level, that never shows as selected.
    isSelected?: boolean; // Draws the node as the selected one, when the caller keeps the selection ('selectsOnClick' is false).
    label?: string; // Shown with the node. Without one, the id is shown, unless the node has an icon or a symbol, which is then all it shows.
    level?: number; // The node's depth in a hierarchy, from 0 at the top. Sets its size and colour. Without one, 1.
    symbol?: string; // Drawn inside the node. '+' is drawn as a plus centred exactly. Any other is drawn as text, a character or two.
    title?: string; // Shown as a tooltip, for a node whose symbol alone does not say what it is.
}

// The symbol a badge shows. 'arrowRight' is an arrow pointing right, as an outline icon set draws one.
export type NetworkDiagramBadgeId = 'arrowRight';

export interface NetworkDiagramOptions {
    actionNodeColors?: NetworkDiagramActionNodeColors; // Draws an action node in the colours of the page's own action buttons. Without them, a pale blue disc with a blue ring and symbol.
    actionNodeSize?: number; // How wide every action node is drawn, ring included, in the diagram's own units, such as 40 to match a page's 40px buttons. Without one, 44.
    chargeStrength?: number;
    compactWidth?: number; // A container narrower than this has every label below its node, whatever 'labelPlacementId' says, because labels beside the nodes take more room sideways.
    disablesNodeDrag?: boolean; // Stops the user dragging a node to a new place. A drag that starts on a node then pans the diagram, as one on the background does.
    disablesPointerZoom?: boolean; // Stops the wheel, a trackpad and a pinch zooming the diagram, so the wheel scrolls the page past it. Dragging still pans, and 'zoomBy' and 'fitView' still zoom.
    fitAlignmentId?: NetworkDiagramFitAlignmentId; // Without one, 'middle'.
    fitsView?: boolean; // After an auto-layout or an update, zooms out and centres so that every node and label is in view.
    focusRingColor?: string; // The ring round the node that has keyboard focus. Any CSS colour. Without one, blue.
    growsActiveNodes?: boolean; // Draws the selected node, and the one under the pointer, a little larger. Without one, true. False keeps every node its own size, for a caller that shows both states by colour.
    hoveredIconNodeColor?: string; // The disc behind the icon of the node under the pointer. Any CSS colour. Without one, the disc does not change.
    iconNodeColor?: string; // The disc behind a node's icon. Any CSS colour, such as the page's background. Without one, white.
    iconNodeSize?: number; // How wide every node with an icon is drawn, ring included, in the diagram's own units. Without one, 44.
    labelHaloColor?: string; // Draws each label on an outline of this colour, so a label that lies over a link can still be read. Any CSS colour, such as the page's background.
    labelPlacementId?: NetworkDiagramLabelPlacementId; // Without one, 'below'.
    linkColor?: string; // The colour of the lines between nodes. Any CSS colour. Without one, a mid grey.
    linkDistance?: number;
    linkWidth?: number; // The width of the lines between nodes. Without one, 2.
    maximumFitScale?: number; // How far a fitted diagram may be enlarged to fill its container. Without one, 1, so a small diagram is centred at full size.
    maximumLabelLength?: number; // Cuts a line of a label longer than this many characters short and ends it with '…'. The whole label is then the node's tooltip, unless the node has a 'title'.
    nodeBorderWidth?: number; // The width of the ring round every node. Without one, 2.
    onBackgroundClick?: () => void; // A click on the diagram away from every node, such as to clear the caller's selection. The click that ends a pan is not one.
    onNodeClick?: (node: NetworkDiagramNode) => void; // Also called when Enter or Space is pressed on a node reached with the keyboard.
    reservesLabelRoom?: boolean; // Lengthens the links round a node with many neighbours, so the neighbours and their labels all fit round it.
    selectedRingColor?: string; // Draws a ring round the selected node, a little apart from it, and nothing else: the node keeps its own colours. Any CSS colour. Without one, a selected node shows in its own ring or disc.
    selectedIconNodeColor?: string; // The disc behind the icon of the selected node, which then keeps its own ring. Any CSS colour. Without one, a selected node with an icon shows in its ring, as any other does.
    selectsOnClick?: boolean; // A click marks its node as selected, and a second click clears it. Without one, true. False leaves the selection to the caller, who marks nodes with 'isSelected'.
    transitionDuration?: number; // How long an update takes to move and fade, in milliseconds. Without one, 400. 0 changes at once.
    wrapsLabels?: boolean; // Breaks a long label of several words onto two lines, so it takes less room sideways.
}

// The colours of an action node. Any CSS colours.
export interface NetworkDiagramActionNodeColors {
    border: string;
    fill: string;
    fillHovered?: string; // Without one, the fill does not change under the pointer.
    symbol: string;
}

// Where a diagram sits when it is shorter than its container, after a fit or a zoom button: 'middle' centres it, and
// 'top' keeps it near the top, near the page's headings, with a gap above it of 5% of the container's height. Either
// way it is centred from side to side.
export type NetworkDiagramFitAlignmentId = 'middle' | 'top';

// 'below' centres every label under its node. 'outside' puts each label in the widest gap between its node's links, so
// the labels of a star fan outwards rather than running into one another.
export type NetworkDiagramLabelPlacementId = 'below' | 'outside';

// ── Network Topology ─ The devices of a network, each at a given place, with its status and load.
export interface NetworkTopologyVisualiserInterface {
    renderNetworkTopology: RenderVisual<NetworkTopologyData, NetworkTopologyOptions>;
}

export interface NetworkTopologyData {
    links: NetworkTopologyLink[];
    nodes: NetworkTopologyNode[];
}

export interface NetworkTopologyLink {
    source: string;
    target: string;
}

export interface NetworkTopologyNode {
    address: string;
    id: string;
    label: string;
    load: number; // Percentage, 0 to 100.
    position: NetworkTopologyPosition;
    statusId: NetworkTopologyStatusId;
    typeId: NetworkTopologyNodeTypeId;
}

export type NetworkTopologyPosition = [number, number, number];

export type NetworkTopologyStatusId = 'degraded' | 'down' | 'healthy';

export type NetworkTopologyNodeTypeId = 'database' | 'router' | 'server' | 'switch';

export interface NetworkTopologyOptions {
    labelsShowOnlyProblems?: boolean;
    trafficIsShown?: boolean;
}

// ── Period Flow Boundaries Chart ─ What flowed in and out over a period, between its opening and closing values.
export interface PeriodFlowBoundariesChartVisualiserInterface {
    renderPeriodFlowBoundaries: RenderVisual<PresentationVisualContentConfig, never>;
}

// ── Polar Chart ─ Measures against a dimension, drawn round a centre.
export interface PolarChartVisualiserInterface {
    renderPolarChart: RenderVisual<PresentationVisualContentConfig, PolarChartOptions>;
}

export interface PolarChartOptions {
    typeId: PresentationPolarTypeId;
}

// ── Range Chart ─ The span between two measures against a dimension.
export interface RangeChartVisualiserInterface {
    renderRangeChart: RenderVisual<PresentationVisualContentConfig, RangeChartOptions>;
}

export interface RangeChartOptions {
    typeId: PresentationRangeTypeId;
}

// ── Sankey Diagram ─ Nodes in columns, joined by bands as wide as the value that flows between them.
export interface SankeyDiagramVisualiserInterface {
    renderSankeyDiagram: RenderVisual<SankeyDiagramData, SankeyDiagramOptions>;
}

export interface SankeyDiagramData {
    links: SankeyDiagramLink[];
    nodes: SankeyDiagramNode[];
}

export interface SankeyDiagramLink {
    source: string;
    target: string;
    value: number;
}

export interface SankeyDiagramNode {
    id: string;
    name: string;
}

export interface SankeyDiagramOptions {
    colorModeId?: VisualiserColorModeId;
    nodePadding?: number;
    nodeWidth?: number;
}

// ── Tree Diagram ─ A hierarchy, given as its top node.
export interface TreeDiagramVisualiserInterface {
    renderTreeDiagram: RenderVisual<TreeDiagramNode, TreeDiagramOptions>;
}

export interface TreeDiagramNode {
    children?: TreeDiagramNode[];
    id: string;
    label: string;
}

export interface TreeDiagramOptions {
    levelGap?: number;
    nodeColors?: Record<TreeDiagramNodeRoleId, { fill: string; stroke: string }>;
    nodeHeight?: number;
    nodeWidth?: number;
    padding?: number;
    siblingGap?: number;
}

export type TreeDiagramNodeRoleId = 'branch' | 'leaf' | 'root';
