import {useRef, useState} from "react";
import type {ComposerComponentId, ComposerComposition, ComposerMotionPresetId, ComposerNode} from "../../../packages/project-model/src";
import {composerComponents, motionPresets} from "../../composer/registry";
import {chooseMotionDropPhase, type MotionDropPhase} from "./timeline-interaction";

type ResizeHandle = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

type PointerSession = {
  pointerId: number;
  nodeId: string;
  mode: ResizeHandle;
  startClientX: number;
  startClientY: number;
  origin: ComposerNode;
  originScene: ComposerComposition;
  lastScene: ComposerComposition | null;
};

const clamp = (value: number, minimum: number, maximum: number): number => Math.min(maximum, Math.max(minimum, value));

const snapValue = (value: number, scene: ComposerComposition, enabled: boolean): number => {
  if (!scene.snapToGrid || !enabled) return value;
  const grid = scene.gridSize;
  const snapped = Math.round(value / grid) * grid;
  const magnetic = [0, 0.05, 0.5, 0.95, 1].find((guide) => Math.abs(value - guide) < Math.max(0.006, grid / 3));
  return magnetic ?? snapped;
};

const replaceNode = (scene: ComposerComposition, node: ComposerNode): ComposerComposition => ({
  ...scene,
  nodes: scene.nodes.map((candidate) => candidate.id === node.id ? node : candidate),
});

const readDraggedComponent = (event: React.DragEvent): ComposerComponentId | null => {
  const value = event.dataTransfer.getData("application/x-motioner-component") || event.dataTransfer.getData("text/plain");
  return composerComponents.some((component) => component.id === value) ? value as ComposerComponentId : null;
};

const isComponentDrag = (event: React.DragEvent): boolean =>
  Array.from(event.dataTransfer.types).includes("application/x-motioner-component");

const isTemplateDrag = (event: React.DragEvent): boolean =>
  Array.from(event.dataTransfer.types).includes("application/x-motioner-template");

const readDraggedTemplate = (event: React.DragEvent): string | null =>
  event.dataTransfer.getData("application/x-motioner-template") || null;

const isMotionDrag = (event: React.DragEvent): boolean =>
  Array.from(event.dataTransfer.types).includes("application/x-motioner-motion-preset");

const readDraggedMotion = (event: React.DragEvent): ComposerMotionPresetId | null => {
  const value = event.dataTransfer.getData("application/x-motioner-motion-preset") || event.dataTransfer.getData("text/plain");
  return motionPresets.some((preset) => preset.id === value && value !== "none") ? value as ComposerMotionPresetId : null;
};

export const ComposerCanvasOverlay: React.FC<{
  composition: ComposerComposition;
  selectedNodeId: string | null;
  currentFrame: number;
  onSelect: (nodeId: string | null) => void;
  onPreview: (composition: ComposerComposition | null) => void;
  onCommit: (composition: ComposerComposition) => void;
  onAdd: (componentId: ComposerComponentId, position: {x: number; y: number}) => void;
  onAddTemplate: (templateId: string, position: {x: number; y: number}) => void;
  onApplyMotion: (nodeId: string, presetId: ComposerMotionPresetId, phase: MotionDropPhase) => void;
}> = ({composition, selectedNodeId, currentFrame, onSelect, onPreview, onCommit, onAdd, onAddTemplate, onApplyMotion}) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<PointerSession | null>(null);
  const [componentDropPosition, setComponentDropPosition] = useState<{x: number; y: number} | null>(null);
  const [motionDrop, setMotionDrop] = useState<{nodeId: string; presetId: ComposerMotionPresetId; phase: MotionDropPhase} | null>(null);

  const beginPointer = (event: React.PointerEvent, node: ComposerNode, mode: ResizeHandle): void => {
    event.preventDefault();
    event.stopPropagation();
    onSelect(node.id);
    if (node.locked) return;
    overlayRef.current?.setPointerCapture(event.pointerId);
    pointerRef.current = {
      pointerId: event.pointerId,
      nodeId: node.id,
      mode,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origin: structuredClone(node),
      originScene: structuredClone(composition),
      lastScene: null,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    const session = pointerRef.current;
    const bounds = overlayRef.current?.getBoundingClientRect();
    if (!session || !bounds || bounds.width <= 0 || bounds.height <= 0) return;
    const dx = (event.clientX - session.startClientX) / bounds.width;
    const dy = (event.clientY - session.startClientY) / bounds.height;
    const origin = session.origin.transform;
    let x = origin.x;
    let y = origin.y;
    let width = origin.width;
    let height = origin.height;
    const useSnap = !event.altKey;

    if (session.mode === "move") {
      x = clamp(snapValue(origin.x + dx, session.originScene, useSnap), 0, Math.max(0, 1 - width));
      y = clamp(snapValue(origin.y + dy, session.originScene, useSnap), 0, Math.max(0, 1 - height));
    } else {
      if (session.mode.includes("e")) width = clamp(snapValue(origin.width + dx, session.originScene, useSnap), 0.03, 1 - origin.x);
      if (session.mode.includes("s")) height = clamp(snapValue(origin.height + dy, session.originScene, useSnap), 0.03, 1 - origin.y);
      if (session.mode.includes("w")) {
        x = clamp(snapValue(origin.x + dx, session.originScene, useSnap), 0, origin.x + origin.width - 0.03);
        width = origin.width + origin.x - x;
      }
      if (session.mode.includes("n")) {
        y = clamp(snapValue(origin.y + dy, session.originScene, useSnap), 0, origin.y + origin.height - 0.03);
        height = origin.height + origin.y - y;
      }
    }
    const nextNode: ComposerNode = {...session.origin, transform: {...session.origin.transform, x, y, width, height}};
    const nextScene = replaceNode(session.originScene, nextNode);
    session.lastScene = nextScene;
    onPreview(nextScene);
  };

  const endPointer = (event: React.PointerEvent<HTMLDivElement>): void => {
    const session = pointerRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    if (overlayRef.current?.hasPointerCapture(event.pointerId)) overlayRef.current.releasePointerCapture(event.pointerId);
    pointerRef.current = null;
    onPreview(null);
    if (session.lastScene) onCommit(session.lastScene);
  };

  const activeNodes = composition.nodes.filter((node) => !node.hidden && currentFrame >= node.timing.from && currentFrame < node.timing.from + node.timing.durationInFrames);
  return <div
    ref={overlayRef}
    className="composer-canvas-overlay"
    tabIndex={0}
    aria-label="Composer 可交互画布"
    onPointerDown={(event) => {if (event.target === event.currentTarget) onSelect(null);}}
    onPointerMove={handlePointerMove}
    onPointerUp={endPointer}
    onPointerCancel={endPointer}
    onDragOver={(event) => {
      if (!isComponentDrag(event) && !isTemplateDrag(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      const bounds = event.currentTarget.getBoundingClientRect();
      setComponentDropPosition({
        x: clamp((event.clientX - bounds.left) / Math.max(1, bounds.width), 0, 1),
        y: clamp((event.clientY - bounds.top) / Math.max(1, bounds.height), 0, 1),
      });
    }}
    onDragLeave={(event) => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
      setComponentDropPosition(null);
    }}
    onDrop={(event) => {
      const templateId = readDraggedTemplate(event);
      const componentId = readDraggedComponent(event);
      if (!templateId && !componentId) return;
      event.preventDefault();
      event.stopPropagation();
      const bounds = event.currentTarget.getBoundingClientRect();
      const position = {
        x: clamp((event.clientX - bounds.left) / Math.max(1, bounds.width), 0, 1),
        y: clamp((event.clientY - bounds.top) / Math.max(1, bounds.height), 0, 1),
      };
      setComponentDropPosition(null);
      if (templateId) onAddTemplate(templateId, position);
      else if (componentId) onAdd(componentId, position);
    }}
  >
    {componentDropPosition && <div className="composer-component-drop" style={{left: `${componentDropPosition.x * 100}%`, top: `${componentDropPosition.y * 100}%`}} aria-hidden="true"><span>在此创建</span></div>}
    {activeNodes.map((node) => {
      const selected = node.id === selectedNodeId;
      const activeMotionDrop = motionDrop?.nodeId === node.id ? motionDrop : null;
      return <div
        key={node.id}
        className={`composer-node-box ${selected ? "selected" : ""} ${node.locked ? "locked" : ""}`}
        style={{left: `${node.transform.x * 100}%`, top: `${node.transform.y * 100}%`, width: `${node.transform.width * 100}%`, height: `${node.transform.height * 100}%`, rotate: `${node.transform.rotation}deg`, zIndex: 20_000 + node.transform.zIndex}}
        onPointerDown={(event) => beginPointer(event, node, "move")}
        onDragOver={(event) => {
          if (!isMotionDrag(event) || node.locked) return;
          const presetId = readDraggedMotion(event);
          const preset = motionPresets.find((candidate) => candidate.id === presetId);
          if (!presetId || !preset) return;
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = "copy";
          const bounds = event.currentTarget.getBoundingClientRect();
          const phase = chooseMotionDropPhase((event.clientX - bounds.left) / Math.max(1, bounds.width), preset.phases);
          if (phase) setMotionDrop({nodeId: node.id, presetId, phase});
        }}
        onDragLeave={(event) => {
          if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
          setMotionDrop((current) => current?.nodeId === node.id ? null : current);
        }}
        onDrop={(event) => {
          if (!activeMotionDrop) return;
          event.preventDefault();
          event.stopPropagation();
          onSelect(node.id);
          onApplyMotion(node.id, activeMotionDrop.presetId, activeMotionDrop.phase);
          setMotionDrop(null);
        }}
        aria-label={`${node.name}${node.locked ? "，已锁定" : ""}`}
      >
        {activeMotionDrop && <span className="canvas-motion-drop-zones" aria-hidden="true"><b className={activeMotionDrop.phase === "enter" ? "active" : ""}>入场</b><b className={activeMotionDrop.phase === "loop" ? "active" : ""}>持续</b><b className={activeMotionDrop.phase === "exit" ? "active" : ""}>退场</b></span>}
        {selected && <>
          <span className="composer-node-label">{node.name}</span>
          {(["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const).map((handle) => <button type="button" tabIndex={-1} aria-label={`调整${handle}`} key={handle} className={`resize-handle handle-${handle}`} onPointerDown={(event) => beginPointer(event, node, handle)} />)}
        </>}
      </div>;
    })}
  </div>;
};
