"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Maximize2, Minus, Plus, Tag, BookOpen, FolderTree } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { startNavigationLoading } from "@/lib/navigation-loading";
import { formatLocalizedDate } from "@/lib/format";
import type { PostMeta } from "@/types/post";
import type { DbCategory } from "@/types/database";

type GraphNodeKind = "post" | "category" | "series" | "tag";

interface GraphNode {
    id: string;
    kind: GraphNodeKind;
    label: string;
    radius: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    fx: number | null;
    fy: number | null;
    degree: number;
    post?: PostMeta;
    categorySlug?: string;
    tagName?: string;
}

interface GraphEdge {
    source: string;
    target: string;
    kind: "category" | "series" | "tag";
}

interface PostKnowledgeGraphProps {
    posts: PostMeta[];
    allCategories: DbCategory[];
    onSelectCategory: (slug: string) => void;
    onSelectTag: (tag: string) => void;
}

const NODE_COLORS = {
    category: "#10b981",
    series: "#0ea5e9",
    tag: "#f59e0b",
} as const;

/**
 * Thông số vật lý và tốc độ animation của Knowledge Graph.
 * Chỉnh trực tiếp các giá trị bên dưới để thay đổi độ giãn node, độ cứng lò xo, lực hút tâm và dòng chảy cạnh.
 */
const GRAPH_PHYSICS = {
    repulsionStrength: 2150, // Lực đẩy giữa các node (lớn hơn -> giãn rộng hơn)
    minRepulsionDistSq: 120, // Giới hạn bình phương khoảng cách tối thiểu để tránh văng quá mạnh
    collisionPadding: 70, // Khoảng cách đệm tối thiểu giữa hai node (px)
    collisionStrength: 0.3, // Độ mạnh lực tách khi hai node đè lên vùng đệm
    edgeTargetLength: {
        category: 235, // Độ dài lý tưởng cạnh Article / Category -> Post (dài hơn cạnh tag)
        series: 165, // Độ dài lý tưởng cạnh Series -> Post
        tag: 140, // Độ dài lý tưởng cạnh Tag -> Post
    },
    postLabelMaxWidth: 210, // Chiều rộng tối đa mỗi dòng tiêu đề bài viết (px) trước khi xuống dòng
    springStrength: 0.04, // Độ cứng kéo đàn hồi dọc theo cạnh
    centerGravity: 0.006, // Lực hút nhẹ giữ đồ thị quanh tâm
    velocityDamping: 0.97, // Ma sát giảm tốc mỗi frame (0..1, nhỏ hơn -> dừng nhanh hơn)
    alphaDecay: 0.96, // Tốc độ nguội của mô phỏng (< 1)
    alphaStopThreshold: 0.002, // Ngưỡng dừng mô phỏng vật lý khi đã ổn định
    flowSpeed: 18, // Tốc độ hạt & nét đứt chạy từ Category/Series/Tag -> Post (px/giây)
} as const;

function wrapCanvasLines(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
): string[] {
    const words = text.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];

    const lines: string[] = [];
    let currentLine = words[0];

    for (let i = 1; i < words.length; i++) {
        const candidate = `${currentLine} ${words[i]}`;
        if (ctx.measureText(candidate).width <= maxWidth) {
            currentLine = candidate;
        } else {
            lines.push(currentLine);
            currentLine = words[i];
        }
    }
    lines.push(currentLine);
    return lines;
}

function drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.arcTo(x + width, y, x + width, y + r, r);
    ctx.lineTo(x + width, y + height - r);
    ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
    ctx.lineTo(x + r, y + height);
    ctx.arcTo(x, y + height, x, y + height - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
}

function advanceGraphPhysics(
    nodes: GraphNode[],
    edges: GraphEdge[],
    nodeMap: Map<string, GraphNode>,
    alpha: number,
): number {
    if (nodes.length === 0 || alpha <= GRAPH_PHYSICS.alphaStopThreshold) return alpha;

    // Pairwise repulsion & collision separation
    for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let distSq = dx * dx + dy * dy;
            if (distSq < 1) {
                dx = 0.7;
                dy = 0.7;
                distSq = 1;
            }
            const dist = Math.sqrt(distSq);
            const repulsion = (GRAPH_PHYSICS.repulsionStrength * alpha) / Math.max(GRAPH_PHYSICS.minRepulsionDistSq, distSq);
            const minDist = a.radius + b.radius + GRAPH_PHYSICS.collisionPadding;
            const overlap = dist < minDist ? ((minDist - dist) / dist) * GRAPH_PHYSICS.collisionStrength : 0;
            const fx = (dx / dist) * repulsion + dx * overlap;
            const fy = (dy / dist) * repulsion + dy * overlap;

            if (a.fx === null) {
                a.vx -= fx;
                a.vy -= fy;
            }
            if (b.fx === null) {
                b.vx += fx;
                b.vy += fy;
            }
        }
    }

    // Spring attraction along edges (independent length per taxonomy kind)
    for (const edge of edges) {
        const a = nodeMap.get(edge.source);
        const b = nodeMap.get(edge.target);
        if (!a || !b) continue;
        const targetLen = GRAPH_PHYSICS.edgeTargetLength[edge.kind];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const force = ((dist - targetLen) / dist) * GRAPH_PHYSICS.springStrength * alpha;
        const fx = dx * force;
        const fy = dy * force;
        if (a.fx === null) {
            a.vx += fx;
            a.vy += fy;
        }
        if (b.fx === null) {
            b.vx -= fx;
            b.vy -= fy;
        }
    }

    // Center gravity + integrate
    for (const node of nodes) {
        if (node.fx !== null && node.fy !== null) {
            node.x = node.fx;
            node.y = node.fy;
            node.vx = 0;
            node.vy = 0;
            continue;
        }
        node.vx = (node.vx - node.x * GRAPH_PHYSICS.centerGravity * alpha) * GRAPH_PHYSICS.velocityDamping;
        node.vy = (node.vy - node.y * GRAPH_PHYSICS.centerGravity * alpha) * GRAPH_PHYSICS.velocityDamping;
        node.x += node.vx;
        node.y += node.vy;
    }

    return alpha * GRAPH_PHYSICS.alphaDecay;
}

export default function PostKnowledgeGraph({
    posts,
    allCategories,
    onSelectCategory,
    onSelectTag,
}: PostKnowledgeGraphProps) {
    const router = useRouter();
    const t = useTranslations("post");
    const locale = useLocale();

    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [showTopics, setShowTopics] = useState(true);
    const [showSeries, setShowSeries] = useState(true);
    const [showTags, setShowTags] = useState(true);
    const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null);
    const [focusedSeriesId, setFocusedSeriesId] = useState<string | null>(null);
    const [zoomDisplay, setZoomDisplay] = useState(100);

    const nodesRef = useRef<GraphNode[]>([]);
    const nodeMapRef = useRef<Map<string, GraphNode>>(new Map());
    const edgesRef = useRef<GraphEdge[]>([]);
    const neighborsRef = useRef<Map<string, Set<string>>>(new Map());
    const cameraRef = useRef<{ x: number; y: number; scale: number }>({ x: 0, y: 0, scale: 1 });
    const alphaRef = useRef<number>(1);
    const flowPhaseRef = useRef<number>(0);
    const reducedMotionRef = useRef<boolean>(false);
    const hoveredIdRef = useRef<string | null>(null);
    const focusedSeriesRef = useRef<string | null>(null);
    const themeTokensRef = useRef<{
        accent: string;
        foreground: string;
        background: string;
        isLight: boolean;
    }>({
        accent: "#ff6b2b",
        foreground: "#ebebeb",
        background: "#101010",
        isLight: false,
    });

    const dragStateRef = useRef<{
        mode: "node" | "pan" | null;
        nodeId: string | null;
        lastX: number;
        lastY: number;
        startX: number;
        startY: number;
        moved: boolean;
    }>({
        mode: null,
        nodeId: null,
        lastX: 0,
        lastY: 0,
        startX: 0,
        startY: 0,
        moved: false,
    });

    useEffect(() => {
        focusedSeriesRef.current = focusedSeriesId;
    }, [focusedSeriesId]);

    const categoryLookup = useMemo(() => {
        const map = new Map<string, DbCategory>();
        for (const c of allCategories) {
            map.set(c.slug, c);
        }
        return map;
    }, [allCategories]);

    const graphData = useMemo(() => {
        const nodes: GraphNode[] = [];
        const nodeMap = new Map<string, GraphNode>();
        const edges: GraphEdge[] = [];
        const neighbors = new Map<string, Set<string>>();

        const ensureNode = (node: GraphNode) => {
            const existing = nodeMap.get(node.id);
            if (existing) return existing;
            nodeMap.set(node.id, node);
            nodes.push(node);
            neighbors.set(node.id, new Set());
            return node;
        };

        const addEdge = (a: string, b: string, kind: GraphEdge["kind"]) => {
            edges.push({ source: a, target: b, kind });
            neighbors.get(a)?.add(b);
            neighbors.get(b)?.add(a);
            const nodeA = nodeMap.get(a);
            const nodeB = nodeMap.get(b);
            if (nodeA) nodeA.degree += 1;
            if (nodeB) nodeB.degree += 1;
        };

        posts.forEach((post, index) => {
            const angle = index * 2.3999632; // Golden angle spiral
            const dist = 42 + Math.sqrt(index + 1) * 34;
            const postId = `post:${post.slug}`;
            ensureNode({
                id: postId,
                kind: "post",
                label: post.title,
                radius: 10,
                x: Math.cos(angle) * dist,
                y: Math.sin(angle) * dist,
                vx: 0,
                vy: 0,
                fx: null,
                fy: null,
                degree: 0,
                post,
            });
        });

        let hubSeed = 0;
        const nextHubCoords = () => {
            hubSeed += 1;
            const angle = hubSeed * 2.3999632 + 0.8;
            const dist = 60 + Math.sqrt(hubSeed) * 38;
            return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist };
        };

        for (const post of posts) {
            const postId = `post:${post.slug}`;

            if (showTopics && post.category) {
                const catId = `cat:${post.category}`;
                const catInfo = categoryLookup.get(post.category);
                const label = post.categoryName || catInfo?.name || post.category;
                const coords = nextHubCoords();
                ensureNode({
                    id: catId,
                    kind: "category",
                    label: catInfo?.icon ? `${catInfo.icon} ${label}` : label,
                    radius: 8,
                    x: coords.x,
                    y: coords.y,
                    vx: 0,
                    vy: 0,
                    fx: null,
                    fy: null,
                    degree: 0,
                    categorySlug: post.category,
                });
                addEdge(catId, postId, "category");
            }

            if (showSeries && post.series) {
                const seriesId = `series:${post.series.slug}`;
                const coords = nextHubCoords();
                ensureNode({
                    id: seriesId,
                    kind: "series",
                    label: post.series.name,
                    radius: 8,
                    x: coords.x,
                    y: coords.y,
                    vx: 0,
                    vy: 0,
                    fx: null,
                    fy: null,
                    degree: 0,
                });
                addEdge(seriesId, postId, "series");
            }

            if (showTags && post.tags) {
                for (const tag of post.tags) {
                    const tagKey = tag.trim().toLowerCase();
                    if (!tagKey) continue;
                    const tagId = `tag:${tagKey}`;
                    const coords = nextHubCoords();
                    ensureNode({
                        id: tagId,
                        kind: "tag",
                        label: `#${tag}`,
                        radius: 6,
                        x: coords.x,
                        y: coords.y,
                        vx: 0,
                        vy: 0,
                        fx: null,
                        fy: null,
                        degree: 0,
                        tagName: tag,
                    });
                    addEdge(tagId, postId, "tag");
                }
            }
        }

        // Size hub nodes slightly by connection count
        for (const node of nodes) {
            if (node.kind === "post") {
                node.radius = Math.min(13, 9 + Math.floor(node.degree * 0.4));
            } else {
                node.radius = Math.min(12, 6 + Math.floor(node.degree * 0.55));
            }
        }

        return { nodes, nodeMap, edges, neighbors };
    }, [categoryLookup, posts, showSeries, showTags, showTopics]);

    const syncThemeTokens = useCallback(() => {
        if (typeof window === "undefined") return;
        const root = document.documentElement;
        const styles = getComputedStyle(root);
        themeTokensRef.current = {
            accent: styles.getPropertyValue("--accent").trim() || "#ff6b2b",
            foreground: styles.getPropertyValue("--foreground").trim() || "#ebebeb",
            background: styles.getPropertyValue("--background").trim() || "#101010",
            isLight: root.classList.contains("light"),
        };
    }, []);

    useEffect(() => {
        syncThemeTokens();
        const observer = new MutationObserver(() => syncThemeTokens());
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["class", "style"],
        });
        return () => observer.disconnect();
    }, [syncThemeTokens]);

    const drawGraph = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.width / dpr;
        const h = canvas.height / dpr;
        const cam = cameraRef.current;
        const { accent, foreground, background, isLight } = themeTokensRef.current;

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        ctx.translate(w / 2 + cam.x, h / 2 + cam.y);
        ctx.scale(cam.scale, cam.scale);

        const activeFocusId = hoveredIdRef.current ?? focusedSeriesRef.current;
        const activeNeighbors = activeFocusId ? neighborsRef.current.get(activeFocusId) : null;

        // Draw animated edges flowing from Category / Series / Tag -> Post
        const flowOffset = flowPhaseRef.current;
        const showFlowAnimation = !reducedMotionRef.current;

        for (let edgeIdx = 0; edgeIdx < edgesRef.current.length; edgeIdx++) {
            const edge = edgesRef.current[edgeIdx];
            const src = nodeMapRef.current.get(edge.source);
            const tgt = nodeMapRef.current.get(edge.target);
            if (!src || !tgt) continue;

            const edgeColor = NODE_COLORS[edge.kind];
            const isHighlighted = Boolean(
                activeFocusId && (edge.source === activeFocusId || edge.target === activeFocusId),
            );
            const isEdgeDimmed = Boolean(activeFocusId && !isHighlighted);

            // Base line in source taxonomy color
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(src.x, src.y);
            ctx.lineTo(tgt.x, tgt.y);
            ctx.strokeStyle = edgeColor;
            ctx.lineWidth = (isHighlighted ? 1.8 : 1.15) / cam.scale;
            ctx.globalAlpha = isEdgeDimmed ? 0.08 : isHighlighted ? 0.55 : 0.28;
            ctx.stroke();

            // Flowing dashed energy stream src -> tgt
            if (showFlowAnimation) {
                ctx.beginPath();
                ctx.moveTo(src.x, src.y);
                ctx.lineTo(tgt.x, tgt.y);
                ctx.strokeStyle = edgeColor;
                ctx.lineWidth = (isHighlighted ? 2.2 : 1.55) / cam.scale;
                ctx.setLineDash([5 / cam.scale, 9 / cam.scale]);
                ctx.lineDashOffset = -(flowOffset / cam.scale);
                ctx.globalAlpha = isEdgeDimmed ? 0.1 : isHighlighted ? 0.95 : 0.65;
                ctx.stroke();
                ctx.setLineDash([]);

                // Traveling pulse particle along src -> tgt
                if (!isEdgeDimmed) {
                    const tPulse = ((flowOffset * 0.012) + edgeIdx * 0.37) % 1;
                    const px = src.x + (tgt.x - src.x) * tPulse;
                    const py = src.y + (tgt.y - src.y) * tPulse;
                    ctx.beginPath();
                    ctx.arc(px, py, (isHighlighted ? 3.0 : 2.3) / cam.scale, 0, Math.PI * 2);
                    ctx.fillStyle = edgeColor;
                    ctx.globalAlpha = isHighlighted ? 1 : 0.85;
                    ctx.fill();
                }
            }
            ctx.restore();
        }

        ctx.globalAlpha = 1;

        // Draw nodes
        for (const node of nodesRef.current) {
            const isPrimary = node.id === activeFocusId;
            const isConnected = Boolean(activeNeighbors?.has(node.id));
            const isDimmed = Boolean(activeFocusId && !isPrimary && !isConnected);

            const fillColor =
                node.kind === "post"
                    ? accent
                    : NODE_COLORS[node.kind];

            ctx.save();
            ctx.globalAlpha = isDimmed ? 0.24 : 1;

            if (isPrimary) {
                ctx.beginPath();
                ctx.arc(node.x, node.y, node.radius + 5, 0, Math.PI * 2);
                ctx.fillStyle = fillColor;
                ctx.globalAlpha = 0.22;
                ctx.fill();
                ctx.globalAlpha = 1;
            }

            ctx.beginPath();
            ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
            ctx.fillStyle = fillColor;
            ctx.fill();

            ctx.lineWidth = (isPrimary ? 2 : 1.2) / cam.scale;
            ctx.strokeStyle = isLight ? "rgba(255,255,255,0.9)" : "rgba(16,16,16,0.9)";
            ctx.stroke();

            // Labels
            const showLabel =
                isPrimary
                || isConnected
                || cam.scale >= 0.85
                || node.kind === "post"
                || node.kind === "category";

            if (showLabel) {
                const invScale = Math.max(0.75, Math.min(1.25, cam.scale));
                const text = node.kind === "category" ? node.label.toUpperCase() : node.label;

                if (node.kind === "post") {
                    const fontSize = 11.5 / invScale;
                    const lineHeight = fontSize * 1.32;
                    ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
                    ctx.textAlign = "center";
                    ctx.textBaseline = "top";
                    ctx.lineJoin = "round";
                    ctx.lineWidth = 3 / invScale;
                    ctx.strokeStyle = background;
                    ctx.fillStyle = foreground;
                    ctx.globalAlpha = isDimmed ? 0.16 : isPrimary ? 1 : 0.94;

                    const lines = wrapCanvasLines(ctx, text, GRAPH_PHYSICS.postLabelMaxWidth / invScale);
                    const startY = node.y + node.radius + 4 / invScale;
                    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
                        const lineY = startY + lineIdx * lineHeight;
                        ctx.strokeText(lines[lineIdx], node.x, lineY);
                        ctx.fillText(lines[lineIdx], node.x, lineY);
                    }
                } else {
                    const isCategory = node.kind === "category";
                    const isTag = node.kind === "tag";
                    const fontSize = (isCategory ? 9.5 : 10) / invScale;
                    ctx.font = `${isCategory ? "700" : "600"} ${fontSize}px system-ui, -apple-system, sans-serif`;
                    const metrics = ctx.measureText(text);
                    const padX = (isCategory ? 8.5 : 6.5) / invScale;
                    const padY = (isCategory ? 3.5 : 2.5) / invScale;
                    const badgeW = metrics.width + padX * 2;
                    const badgeH = fontSize + padY * 2;
                    const badgeX = node.x - badgeW / 2;
                    const badgeY = node.y + node.radius + 4 / invScale;
                    const badgeRadius = isCategory
                        ? badgeH / 2
                        : isTag
                            ? 4 / invScale
                            : 6 / invScale;

                    const badgeBg = isCategory
                        ? "rgba(16, 185, 129, 0.16)"
                        : isTag
                            ? "rgba(245, 158, 11, 0.16)"
                            : "rgba(14, 165, 233, 0.16)";
                    const badgeBorder = isCategory
                        ? "rgba(16, 185, 129, 0.48)"
                        : isTag
                            ? "rgba(245, 158, 11, 0.45)"
                            : "rgba(14, 165, 233, 0.45)";
                    const badgeText = isCategory
                        ? (isLight ? "#047857" : "#34d399")
                        : isTag
                            ? (isLight ? "#b45309" : "#fbbf24")
                            : (isLight ? "#0369a1" : "#38bdf8");

                    ctx.globalAlpha = isDimmed ? 0.18 : isPrimary ? 1 : 0.94;
                    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeRadius);
                    ctx.fillStyle = badgeBg;
                    ctx.fill();
                    ctx.lineWidth = (isPrimary ? 1.5 : 1) / cam.scale;
                    ctx.strokeStyle = badgeBorder;
                    ctx.stroke();

                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillStyle = badgeText;
                    ctx.fillText(text, node.x, badgeY + badgeH / 2 + 0.5 / invScale);
                }
            }

            ctx.restore();
        }

        ctx.restore();
    }, []);

    const stepPhysics = useCallback(() => {
        alphaRef.current = advanceGraphPhysics(
            nodesRef.current,
            edgesRef.current,
            nodeMapRef.current,
            alphaRef.current,
        );
    }, []);

    useEffect(() => {
        const prevCoords = new Map(nodesRef.current.map((n) => [n.id, { x: n.x, y: n.y }]));
        const clonedNodes = graphData.nodes.map((node) => {
            const prev = prevCoords.get(node.id);
            return prev ? { ...node, x: prev.x, y: prev.y } : { ...node };
        });
        nodesRef.current = clonedNodes;
        nodeMapRef.current = new Map(clonedNodes.map((n) => [n.id, n]));
        edgesRef.current = graphData.edges.map((edge) => ({ ...edge }));
        neighborsRef.current = graphData.neighbors;
        setFocusedSeriesId(null);
        setHoveredNode(null);
        hoveredIdRef.current = null;

        const reducedMotion = typeof window !== "undefined"
            && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        reducedMotionRef.current = reducedMotion;

        if (reducedMotion) {
            alphaRef.current = 1;
            for (let i = 0; i < 150; i++) {
                stepPhysics();
            }
            alphaRef.current = 0;
            drawGraph();
            return;
        }

        alphaRef.current = 1;
    }, [drawGraph, graphData, stepPhysics]);

    // Main animation + ResizeObserver loop
    useEffect(() => {
        const container = containerRef.current;
        const canvas = canvasRef.current;
        if (!container || !canvas) return;

        const resizeCanvas = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const w = Math.max(300, container.clientWidth);
            const h = Math.max(420, container.clientHeight);
            canvas.width = Math.floor(w * dpr);
            canvas.height = Math.floor(h * dpr);
            canvas.style.width = `${w}px`;
            canvas.style.height = `${h}px`;
            drawGraph();
        };

        resizeCanvas();
        const resizeObserver = new ResizeObserver(resizeCanvas);
        resizeObserver.observe(container);

        let rafId = 0;
        let lastTime = performance.now();

        const handleVisibilityChange = () => {
            if (!document.hidden) {
                lastTime = performance.now();
            }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);

        const tick = (now: number) => {
            const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
            lastTime = now;

            const isPhysicsActive =
                alphaRef.current > GRAPH_PHYSICS.alphaStopThreshold
                || dragStateRef.current.mode === "node";
            const isFlowActive =
                !reducedMotionRef.current
                && !document.hidden
                && edgesRef.current.length > 0;

            if (isFlowActive) {
                flowPhaseRef.current = (flowPhaseRef.current + dt * GRAPH_PHYSICS.flowSpeed) % 10000;
            }
            if (isPhysicsActive) {
                stepPhysics();
            }
            if (isPhysicsActive || isFlowActive) {
                drawGraph();
            }

            rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(rafId);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            resizeObserver.disconnect();
        };
    }, [drawGraph, stepPhysics]);

    // Non-passive wheel zoom handler
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const handleWheel = (e: WheelEvent) => {
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            const cam = cameraRef.current;
            const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
            const nextScale = Math.min(2.6, Math.max(0.35, cam.scale * zoomFactor));
            if (nextScale === cam.scale) return;

            const wx = (mx - rect.width / 2 - cam.x) / cam.scale;
            const wy = (my - rect.height / 2 - cam.y) / cam.scale;
            cam.scale = nextScale;
            cam.x = mx - rect.width / 2 - wx * nextScale;
            cam.y = my - rect.height / 2 - wy * nextScale;
            setZoomDisplay(Math.round(nextScale * 100));
            drawGraph();
        };

        canvas.addEventListener("wheel", handleWheel, { passive: false });
        return () => canvas.removeEventListener("wheel", handleWheel);
    }, [drawGraph]);

    const screenToWorld = useCallback((clientX: number, clientY: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        const cam = cameraRef.current;
        return {
            x: (clientX - rect.left - rect.width / 2 - cam.x) / cam.scale,
            y: (clientY - rect.top - rect.height / 2 - cam.y) / cam.scale,
        };
    }, []);

    const hitTestNode = useCallback((wx: number, wy: number): GraphNode | null => {
        const hitPad = 6 / cameraRef.current.scale;
        for (let i = nodesRef.current.length - 1; i >= 0; i--) {
            const node = nodesRef.current[i];
            const dx = wx - node.x;
            const dy = wy - node.y;
            const r = node.radius + hitPad;
            if (dx * dx + dy * dy <= r * r) {
                return node;
            }
        }
        return null;
    }, []);

    function adjustZoom(factor: number) {
        const cam = cameraRef.current;
        cam.scale = Math.min(2.6, Math.max(0.35, cam.scale * factor));
        setZoomDisplay(Math.round(cam.scale * 100));
        drawGraph();
    }

    function resetCamera() {
        cameraRef.current = { x: 0, y: 0, scale: 1 };
        setZoomDisplay(100);
        setFocusedSeriesId(null);
        drawGraph();
    }

    return (
        <div className="rounded-xl border border-(--border-color) bg-background/70 backdrop-blur-xs overflow-hidden shadow-xs">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--border-color) px-4 py-2.5 bg-foreground/[0.02]">
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setShowTopics((prev) => !prev)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${showTopics
                            ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-500"
                            : "border-(--border-color) bg-background/60 text-foreground/55 hover:text-foreground"
                            }`}
                    >
                        <FolderTree size={12} />
                        <span>{t("graphTopics")}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowSeries((prev) => !prev)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${showSeries
                            ? "border-sky-500/40 bg-sky-500/12 text-sky-500"
                            : "border-(--border-color) bg-background/60 text-foreground/55 hover:text-foreground"
                            }`}
                    >
                        <BookOpen size={12} />
                        <span>{t("graphSeries")}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowTags((prev) => !prev)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${showTags
                            ? "border-amber-500/40 bg-amber-500/12 text-amber-500"
                            : "border-(--border-color) bg-background/60 text-foreground/55 hover:text-foreground"
                            }`}
                    >
                        <Tag size={12} />
                        <span>{t("graphTags")}</span>
                    </button>

                    <span className="hidden sm:inline-block text-[11px] font-mono text-foreground/50 pl-1">
                        {t("graphStats", { nodes: graphData.nodes.length, edges: graphData.edges.length })}
                    </span>
                </div>

                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => adjustZoom(0.84)}
                        aria-label={t("graphZoomOut")}
                        title={t("graphZoomOut")}
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-(--border-color) bg-background/70 text-foreground/70 hover:text-foreground cursor-pointer"
                    >
                        <Minus size={13} />
                    </button>
                    <span className="min-w-11 text-center font-mono text-[11px] text-foreground/60 tabular-nums">
                        {zoomDisplay}%
                    </span>
                    <button
                        type="button"
                        onClick={() => adjustZoom(1.18)}
                        aria-label={t("graphZoomIn")}
                        title={t("graphZoomIn")}
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-(--border-color) bg-background/70 text-foreground/70 hover:text-foreground cursor-pointer"
                    >
                        <Plus size={13} />
                    </button>
                    <button
                        type="button"
                        onClick={resetCamera}
                        aria-label={t("graphResetView")}
                        title={t("graphResetView")}
                        className="ml-1 inline-flex h-7 items-center gap-1 rounded border border-(--border-color) bg-background/70 px-2 text-xs text-foreground/70 hover:text-foreground cursor-pointer"
                    >
                        <Maximize2 size={12} />
                        <span className="hidden sm:inline">{t("graphReset")}</span>
                    </button>
                </div>
            </div>

            {/* Canvas Stage */}
            <div ref={containerRef} className="relative h-[560px] md:h-[640px] w-full select-none">
                <canvas
                    ref={canvasRef}
                    onPointerDown={(e) => {
                        const canvas = canvasRef.current;
                        if (!canvas) return;
                        canvas.setPointerCapture(e.pointerId);
                        const world = screenToWorld(e.clientX, e.clientY);
                        const hit = hitTestNode(world.x, world.y);
                        if (hit) {
                            hit.fx = hit.x;
                            hit.fy = hit.y;
                            dragStateRef.current = {
                                mode: "node",
                                nodeId: hit.id,
                                lastX: e.clientX,
                                lastY: e.clientY,
                                startX: e.clientX,
                                startY: e.clientY,
                                moved: false,
                            };
                            alphaRef.current = Math.max(alphaRef.current, 0.35);
                        } else {
                            dragStateRef.current = {
                                mode: "pan",
                                nodeId: null,
                                lastX: e.clientX,
                                lastY: e.clientY,
                                startX: e.clientX,
                                startY: e.clientY,
                                moved: false,
                            };
                        }
                    }}
                    onPointerMove={(e) => {
                        const drag = dragStateRef.current;
                        if (drag.mode === "node" && drag.nodeId) {
                            const travel = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
                            if (travel >= 5) drag.moved = true;
                            const node = nodeMapRef.current.get(drag.nodeId);
                            if (node) {
                                const world = screenToWorld(e.clientX, e.clientY);
                                node.fx = world.x;
                                node.fy = world.y;
                                node.x = world.x;
                                node.y = world.y;
                                alphaRef.current = Math.max(alphaRef.current, 0.25);
                                drawGraph();
                            }
                            return;
                        }
                        if (drag.mode === "pan") {
                            const travel = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
                            if (travel >= 5) drag.moved = true;
                            cameraRef.current.x += e.clientX - drag.lastX;
                            cameraRef.current.y += e.clientY - drag.lastY;
                            drag.lastX = e.clientX;
                            drag.lastY = e.clientY;
                            drawGraph();
                            return;
                        }

                        const world = screenToWorld(e.clientX, e.clientY);
                        const hit = hitTestNode(world.x, world.y);
                        const nextHoveredId = hit?.id ?? null;
                        if (hoveredIdRef.current !== nextHoveredId) {
                            hoveredIdRef.current = nextHoveredId;
                            setHoveredNode(hit);
                            if (canvasRef.current) {
                                canvasRef.current.style.cursor = hit ? "pointer" : "grab";
                            }
                            drawGraph();
                        }
                    }}
                    onPointerUp={(e) => {
                        const drag = dragStateRef.current;
                        const wasClick = !drag.moved;
                        if (drag.mode === "node" && drag.nodeId) {
                            const node = nodeMapRef.current.get(drag.nodeId);
                            if (node) {
                                node.fx = null;
                                node.fy = null;
                                if (wasClick) {
                                    if (node.kind === "post" && node.post) {
                                        const href = `/post/${node.post.slug}`;
                                        startNavigationLoading(href);
                                        router.push(href);
                                    } else if (node.kind === "category" && node.categorySlug) {
                                        onSelectCategory(node.categorySlug);
                                    } else if (node.kind === "tag" && node.tagName) {
                                        onSelectTag(node.tagName);
                                    } else if (node.kind === "series") {
                                        setFocusedSeriesId((prev) => (prev === node.id ? null : node.id));
                                        drawGraph();
                                    }
                                }
                            }
                        } else if (wasClick && focusedSeriesRef.current) {
                            setFocusedSeriesId(null);
                            drawGraph();
                        }
                        dragStateRef.current.mode = null;
                        dragStateRef.current.nodeId = null;
                        try {
                            canvasRef.current?.releasePointerCapture(e.pointerId);
                        } catch {
                            // Ignore release failures
                        }
                    }}
                    onPointerLeave={() => {
                        if (hoveredIdRef.current) {
                            hoveredIdRef.current = null;
                            setHoveredNode(null);
                            drawGraph();
                        }
                    }}
                    className="block h-full w-full touch-none cursor-grab"
                />

                {/* Legend */}
                <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-lg border border-(--border-color)/80 bg-background/85 backdrop-blur-sm px-3 py-1.5 text-[11px] text-foreground/75">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                        <span>{t("graphLegendPost")}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                        <span>{t("graphTopics")}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                        <span>{t("graphSeries")}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                        <span>{t("graphTags")}</span>
                    </span>
                </div>

                {/* Hover Node Preview Card */}
                {hoveredNode && (
                    <div className="pointer-events-none absolute top-3 right-3 z-10 w-80 rounded-xl border border-(--border-color) bg-background/95 backdrop-blur-md px-3.5 pt-2.5 pb-3.5 shadow-xl space-y-1.5">
                        {hoveredNode.kind === "post" && hoveredNode.post ? (
                            <>
                                <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase text-foreground/55">
                                    <span className="text-accent font-bold tracking-wide">
                                        {hoveredNode.post.categoryName || hoveredNode.post.category || t("graphLegendPost")}
                                    </span>
                                    <span>
                                        {hoveredNode.post.readingTime}m · {hoveredNode.post.date ? formatLocalizedDate(hoveredNode.post.date, locale) : ""}
                                    </span>
                                </div>
                                <h4 className="text-sm font-semibold text-foreground line-clamp-2">
                                    {hoveredNode.post.title}
                                </h4>
                                {hoveredNode.post.description && (
                                    <p className="text-xs text-foreground/65 line-clamp-2">
                                        {hoveredNode.post.description}
                                    </p>
                                )}
                                <p className="text-[11px] text-accent pt-0.5">
                                    {t("graphClickToOpen")}
                                </p>
                            </>
                        ) : (
                            <>
                                <span
                                    className={`text-[10px] font-mono font-bold uppercase tracking-wide ${hoveredNode.kind === "category"
                                        ? "text-emerald-500"
                                        : hoveredNode.kind === "series"
                                            ? "text-sky-500"
                                            : "text-amber-500"
                                        }`}
                                >
                                    {hoveredNode.kind === "category"
                                        ? t("graphTopics")
                                        : hoveredNode.kind === "series"
                                            ? t("graphSeries")
                                            : t("graphTags")}
                                </span>
                                <h4 className="text-sm font-semibold text-foreground truncate">
                                    {hoveredNode.label}
                                </h4>
                                <p className="text-xs text-foreground/65">
                                    {t("graphConnectedPosts", { count: hoveredNode.degree })}
                                </p>
                                {(hoveredNode.kind === "category" || hoveredNode.kind === "tag") && (
                                    <p className="text-[11px] text-accent">
                                        {t("graphClickToFilter")}
                                    </p>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
