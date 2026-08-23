import type {
  DataArrayInspectorField,
  DataArrayColumn,
  InspectorField,
  InspectorSection,
  MediaInspectorField,
} from "../../../packages/template-sdk/src";
import {getMediaAssetId, normalizeMediaPlacement} from "../../../packages/template-sdk/src";
import type {ProjectAsset} from "../../../packages/project-model/src";
import type {AnyTemplateManifest} from "../../templates/catalog";
import {useEffect, useRef, useState} from "react";
import {ArrowDown, ArrowUp, Check, GripVertical, RotateCcw, Trash2, X} from "lucide-react";
import {parseCsv} from "./csv";
import {InspectorGroup} from "./InspectorGroup";
import {RangeNumberControl} from "./PropertyControls";
import {Select} from "./Select";

const sectionLabels: Record<InspectorSection, string> = {
  content: "内容",
  data: "数据 / 素材",
  source: "来源",
  style: "样式",
  animation: "动画",
  layout: "布局",
};

const orderedSections: InspectorSection[] = [
  "content",
  "data",
  "source",
  "layout",
  "style",
  "animation",
];

type InspectorProps = {
  manifest: AnyTemplateManifest;
  props: Record<string, unknown>;
  assets: ProjectAsset[];
  onChange: (key: string, value: unknown) => void;
  onChangeMany?: (patch: Record<string, unknown>) => void;
  onPickMedia: (field: Extract<InspectorField, {control: "media"}>) => Promise<void>;
  onPickMediaBatch?: (fields: ReadonlyArray<MediaInspectorField>) => Promise<void>;
};

export type MediaSortItem = {
  id: string;
  sourceSlot: number;
  value: unknown;
};

export const reorderMediaItems = (
  items: ReadonlyArray<MediaSortItem>,
  fromIndex: number,
  toIndex: number,
): MediaSortItem[] => {
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= items.length || toIndex >= items.length || fromIndex === toIndex) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (moved) next.splice(toIndex, 0, moved);
  return next;
};

export const createMediaSortItems = (
  fields: ReadonlyArray<MediaInspectorField>,
  props: Record<string, unknown>,
): MediaSortItem[] => fields.flatMap((field, index) => {
  const value = props[field.key];
  const assetId = getMediaAssetId(value);
  return assetId ? [{id: `${field.key}:${index}:${assetId}`, sourceSlot: index + 1, value}] : [];
});

export const buildMediaSortPatch = (
  fields: ReadonlyArray<MediaInspectorField>,
  props: Record<string, unknown>,
  orderedItems: ReadonlyArray<MediaSortItem>,
): Record<string, unknown> => Object.fromEntries(fields.map((field, index) => [
  field.key,
  orderedItems[index]?.value ?? {...normalizeMediaPlacement(props[field.key]), assetId: ""},
]));

const MediaSortMode: React.FC<{
  initialItems: ReadonlyArray<MediaSortItem>;
  onCommit: (items: ReadonlyArray<MediaSortItem>) => void;
  onClose: () => void;
}> = ({initialItems, onCommit, onClose}) => {
  const [items, setItems] = useState<MediaSortItem[]>(() => [...initialItems]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("已进入素材排序模式");
  const itemsRef = useRef(items);
  const activeIdRef = useRef<string | null>(null);
  const didMoveRef = useRef(false);

  const applyOrder = (next: MediaSortItem[], movedId: string): void => {
    itemsRef.current = next;
    setItems(next);
    const position = next.findIndex((item) => item.id === movedId) + 1;
    const moved = next.find((item) => item.id === movedId);
    if (moved && position > 0) setAnnouncement(`素材插槽 ${moved.sourceSlot} 已移至第 ${position} 位`);
  };

  const moveItem = (itemId: string, toIndex: number, commit = false): void => {
    const fromIndex = itemsRef.current.findIndex((item) => item.id === itemId);
    const boundedIndex = Math.max(0, Math.min(itemsRef.current.length - 1, toIndex));
    if (fromIndex < 0 || fromIndex === boundedIndex) return;
    const next = reorderMediaItems(itemsRef.current, fromIndex, boundedIndex);
    didMoveRef.current = true;
    applyOrder(next, itemId);
    if (commit) onCommit(next);
  };

  const finishPointerSort = (): void => {
    if (!activeIdRef.current) return;
    activeIdRef.current = null;
    setDraggedId(null);
    if (didMoveRef.current) onCommit(itemsRef.current);
    didMoveRef.current = false;
  };

  return (
    <section className="media-sort-mode" aria-labelledby="media-sort-heading">
      <header className="media-sort-header">
        <div>
          <h3 id="media-sort-heading">素材排序</h3>
          <p>拖动编号调整顺序，松开即保存</p>
        </div>
        <button className="media-sort-done" type="button" onClick={onClose}><Check />完成</button>
      </header>
      <div className="media-sort-grid">
        {items.map((item) => (
          <div
            className={`media-sort-item ${draggedId === item.id ? "media-sort-item-active" : ""}`}
            data-media-sort-id={item.id}
            key={item.id}
          >
            <span>插槽 <b>{String(item.sourceSlot).padStart(2, "0")}</b></span>
            <button
              className="media-sort-handle"
              type="button"
              draggable={false}
              aria-label={`拖动素材插槽 ${item.sourceSlot} 排序；方向键可移动`}
              title="拖动排序"
              onDragStart={(event) => event.preventDefault()}
              onPointerDown={(event) => {
                event.preventDefault();
                event.currentTarget.focus({preventScroll: true});
                event.currentTarget.setPointerCapture(event.pointerId);
                activeIdRef.current = item.id;
                didMoveRef.current = false;
                setDraggedId(item.id);
              }}
              onPointerMove={(event) => {
                if (activeIdRef.current !== item.id) return;
                const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-media-sort-id]");
                if (!target) return;
                const targetIndex = itemsRef.current.findIndex((candidate) => candidate.id === target.dataset.mediaSortId);
                moveItem(item.id, targetIndex);
              }}
              onPointerUp={(event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                finishPointerSort();
              }}
              onPointerCancel={finishPointerSort}
              onLostPointerCapture={finishPointerSort}
              onKeyDown={(event) => {
                const currentIndex = itemsRef.current.findIndex((candidate) => candidate.id === item.id);
                const targetIndex = event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? itemsRef.current.length - 1
                    : event.key === "ArrowLeft" || event.key === "ArrowUp"
                      ? currentIndex - 1
                      : event.key === "ArrowRight" || event.key === "ArrowDown"
                        ? currentIndex + 1
                        : currentIndex;
                if (targetIndex === currentIndex) return;
                event.preventDefault();
                moveItem(item.id, targetIndex, true);
              }}
            >
              <GripVertical aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      <p className="sr-only" aria-live="polite">{announcement}</p>
    </section>
  );
};

const asRows = (value: unknown): Array<Record<string, unknown>> =>
  Array.isArray(value)
    ? value.filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null)
    : [];

const coerceCellValue = (value: string, column: DataArrayColumn): unknown => {
  if (column.kind === "number") return Number(value) || 0;
  if (column.kind === "select") {
    return column.options.find((option) => option.value === value || option.label === value)?.value ?? value;
  }
  return value;
};

const DataArrayEditor: React.FC<{
  field: DataArrayInspectorField;
  value: unknown;
  onChange: (value: Array<Record<string, unknown>>) => void;
}> = ({field, value, onChange}) => {
  const rows = asRows(value);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const updateCell = (index: number, key: string, nextValue: unknown): void => {
    onChange(rows.map((row, rowIndex) => rowIndex === index ? {...row, [key]: nextValue} : row));
  };

  const move = (index: number, direction: -1 | 1): void => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const pasteTable = (event: React.ClipboardEvent<HTMLDivElement>): void => {
    const text = event.clipboardData.getData("text/plain");
    if (!text.includes("\t") && !text.includes("\n")) return;
    const parsed = text.trim().split(/\r?\n/).map((line) => {
      const cells = line.split("\t");
      return Object.fromEntries(field.columns.map((column, index) => [
        column.key,
        coerceCellValue(cells[index] ?? "", column),
      ]));
    }).slice(0, field.maxItems);
    if (parsed.length > 0) {
      event.preventDefault();
      onChange(parsed);
    }
  };

  const importCsv = async (file: File): Promise<void> => {
    const records = parseCsv(await file.text()).slice(0, field.maxItems);
    const next = records.map((record) => Object.fromEntries(field.columns.map((column) => {
      const raw = record[column.key] ?? record[column.label] ?? "";
      return [column.key, coerceCellValue(raw, column)];
    })));
    if (next.length > 0) onChange(next);
  };

  return (
    <div className="data-editor" onPaste={pasteTable}>
      <div className="data-grid data-grid-header" style={{gridTemplateColumns: `24px ${field.columns.map((column) => `${column.width ?? 1}fr`).join(" ")} 62px`}}>
        <span>#</span>
        {field.columns.map((column) => <span key={column.key}>{column.label}</span>)}
        <span />
      </div>
      {rows.map((row, index) => (
        <div className={`data-grid ${dragIndex === index ? "data-row-dragging" : ""}`} draggable key={index} onDragStart={() => setDragIndex(index)} onDragEnd={() => setDragIndex(null)} onDragOver={(event) => event.preventDefault()} onDrop={() => {
          if (dragIndex === null || dragIndex === index) return;
          const next = [...rows];
          const [moved] = next.splice(dragIndex, 1);
          if (moved) next.splice(index, 0, moved);
          onChange(next);
          setDragIndex(null);
        }} style={{gridTemplateColumns: `24px ${field.columns.map((column) => `${column.width ?? 1}fr`).join(" ")} 62px`}}>
          <span className="row-index" title="拖动排序">{index + 1}</span>
          {field.columns.map((column) => column.kind === "select" ? (
            <Select
              key={column.key}
              ariaLabel={`${field.label} ${index + 1} ${column.label}`}
              value={String(row[column.key] ?? "")}
              options={column.options}
              onChange={(nextValue) => updateCell(index, column.key, nextValue)}
            />
          ) : (
            <input
              key={column.key}
              type={column.kind === "number" ? "number" : column.kind === "color" ? "color" : "text"}
              value={String(row[column.key] ?? "")}
              onChange={(event) => updateCell(index, column.key, coerceCellValue(event.target.value, column))}
              aria-label={`${field.label} ${index + 1} ${column.label}`}
            />
          ))}
          <span className="row-actions">
            <button type="button" className="icon-btn" aria-label="上移" disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp /></button>
            <button type="button" className="icon-btn" aria-label="下移" disabled={index === rows.length - 1} onClick={() => move(index, 1)}><ArrowDown /></button>
            <button type="button" className="icon-btn" aria-label="删除" disabled={rows.length <= (field.minItems ?? 0)} onClick={() => onChange(rows.filter((_row, rowIndex) => rowIndex !== index))}><X /></button>
          </span>
        </div>
      ))}
      <button
        className="add-row-button"
        type="button"
        disabled={rows.length >= field.maxItems}
        onClick={() => onChange([...rows, {...(field.createNewItem?.(rows) ?? field.newItem)}])}
      >
        + 添加数据项
      </button>
      <button className="add-row-button secondary-row-button" type="button" onClick={() => csvInputRef.current?.click()}>导入 CSV…</button>
      <input ref={csvInputRef} className="sr-only" type="file" accept=".csv,text/csv" onChange={(event) => {const file = event.target.files?.[0]; if (file) void importCsv(file).finally(() => {event.target.value = "";});}} />
      <p className="field-help">可粘贴 Numbers / Excel、拖动排序或导入 CSV，最多 {field.maxItems} 项</p>
    </div>
  );
};

export const FieldControl: React.FC<{
  field: InspectorField;
  value: unknown;
  defaultValue?: unknown;
  assets: ProjectAsset[];
  onChange: (value: unknown) => void;
  onPickMedia: () => Promise<void>;
  onRequestMediaSort?: () => void;
}> = ({field, value, defaultValue, assets, onChange, onPickMedia, onRequestMediaSort}) => {
  if (field.control === "data-array") {
    return <DataArrayEditor field={field} value={value} onChange={onChange} />;
  }
  if (field.control === "media") {
    const placement = normalizeMediaPlacement(value);
    const defaultPlacement = normalizeMediaPlacement(defaultValue);
    const asset = assets.find((candidate) => candidate.id === placement.assetId);
    const updateFocus = (event: React.PointerEvent<HTMLButtonElement>): void => {
      if (event.type === "pointermove" && event.buttons !== 1) return;
      if (event.type === "pointerdown") event.currentTarget.setPointerCapture(event.pointerId);
      const bounds = event.currentTarget.getBoundingClientRect();
      onChange({
        ...placement,
        focalX: Math.max(0, Math.min(100, (event.clientX - bounds.left) / bounds.width * 100)),
        focalY: Math.max(0, Math.min(100, (event.clientY - bounds.top) / bounds.height * 100)),
      });
    };
    const preventNativeDrag = (event: React.DragEvent<HTMLElement>): void => event.preventDefault();
    return (
      <div className="media-picker">
        {asset?.thumbnailPath && <button className="media-crop-preview" type="button" draggable={false} aria-label="拖动调整素材焦点" title="拖动调整显示焦点" onDragStart={preventNativeDrag} onPointerDown={(event) => {event.preventDefault(); updateFocus(event);}} onPointerMove={updateFocus}>
          {/* eslint-disable-next-line @remotion/warn-native-media-tag -- editor-only cached thumbnail, excluded from compositions */}
          <img className="media-thumbnail" src={`file://${encodeURI(asset.thumbnailPath)}`} alt="" draggable={false} onDragStart={preventNativeDrag} style={{objectFit: placement.fit, objectPosition: `${placement.focalX}% ${placement.focalY}%`, transform: `scale(${placement.scale})`}} />
          <i className="media-focus-marker" style={{left: `${placement.focalX}%`, top: `${placement.focalY}%`}} aria-hidden="true" />
        </button>}
        <div className="media-picker-actions">
          <button type="button" onClick={() => void onPickMedia()}>{asset ? "替换素材" : "选择素材…"}</button>
          <span title={asset?.path}>{asset?.path.split(/[\\/]/).at(-1) ?? "尚未选择"}{asset?.width && asset?.height ? ` · ${asset.width}×${asset.height}` : ""}{asset?.proxyPath ? " · 已缓存代理" : ""}{asset?.durationSeconds ? ` · ${asset.durationSeconds.toFixed(1)} 秒` : ""}</span>
          {asset && onRequestMediaSort && <button className="media-sort-trigger" type="button" onClick={onRequestMediaSort} title="进入极简素材排序"><GripVertical />排序</button>}
          {asset && <button className="media-clear" type="button" onClick={() => onChange({...placement, assetId: ""})}><Trash2 />删除</button>}
        </div>
        {asset && field.viewControls !== false && <div className="media-placement-controls">
          <label><span>显示方式</span><Select ariaLabel={`${field.label}显示方式`} value={placement.fit} options={[{value: "cover", label: "填满裁切"}, {value: "contain", label: "完整显示"}, {value: "fill", label: "拉伸"}]} onChange={(fit) => onChange({...placement, fit: fit as typeof placement.fit})} /></label>
          <label><span>焦点 X</span><RangeNumberControl ariaLabel={`${field.label}焦点 X`} value={placement.focalX} min={0} max={100} step={1} resetValue={50} showSlider onChange={(focalX) => onChange({...placement, focalX})} /></label>
          <label><span>焦点 Y</span><RangeNumberControl ariaLabel={`${field.label}焦点 Y`} value={placement.focalY} min={0} max={100} step={1} resetValue={50} showSlider onChange={(focalY) => onChange({...placement, focalY})} /></label>
          <label><span>素材缩放</span><RangeNumberControl ariaLabel={`${field.label}素材缩放`} value={placement.scale} min={0.5} max={3} step={0.05} resetValue={1} showSlider onChange={(scale) => onChange({...placement, scale})} /></label>
          <button className="media-view-reset" type="button" onClick={() => onChange({...defaultPlacement, assetId: placement.assetId})} title="恢复默认取景"><RotateCcw />重置取景</button>
        </div>}
      </div>
    );
  }
  if (field.control === "color") {
    const color = typeof value === "string" ? value : "#47A7FF";
    return (
      <div className="color-control">
        <input type="color" value={color} onChange={(event) => onChange(event.target.value)} />
        <input value={color.toUpperCase()} maxLength={9} onChange={(event) => onChange(event.target.value)} />
      </div>
    );
  }
  if (field.control === "select") {
    return <Select ariaLabel={field.label} value={String(value ?? "")} options={field.options.map((option) => ({value: String(option.value), label: option.label}))} onChange={(nextValue) => {
      const option = field.options.find((candidate) => String(candidate.value) === nextValue);
      onChange(option?.value ?? nextValue);
    }} />;
  }
  if (field.control === "boolean") {
    return <input className="switch-control" type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />;
  }
  if (field.control === "number") {
    return <RangeNumberControl ariaLabel={field.label} value={typeof value === "number" ? value : 0} min={field.min ?? -1_000_000} max={field.max ?? 1_000_000} step={field.step ?? 1} resetValue={typeof defaultValue === "number" ? defaultValue : undefined} showSlider={field.min !== undefined && field.max !== undefined} onChange={onChange} />;
  }
  if (field.control === "textarea") {
    return <textarea value={String(value ?? "")} maxLength={field.maxLength} rows={field.rows ?? 4} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} />;
  }
  return <input value={String(value ?? "")} maxLength={field.maxLength} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} />;
};

export const Inspector: React.FC<InspectorProps> = ({
  manifest,
  props,
  assets,
  onChange,
  onChangeMany,
  onPickMedia,
  onPickMediaBatch,
}) => {
  const [mediaSortItems, setMediaSortItems] = useState<MediaSortItem[] | null>(null);
  const mediaFields = manifest.fields.filter((field): field is MediaInspectorField => field.control === "media");
  const occupiedMediaItems = createMediaSortItems(mediaFields, props);
  const canSortMedia = Boolean(onChangeMany && occupiedMediaItems.length > 1);

  useEffect(() => setMediaSortItems(null), [manifest.id]);

  if (mediaSortItems) {
    return (
      <MediaSortMode
        initialItems={mediaSortItems}
        onCommit={(items) => onChangeMany?.(buildMediaSortPatch(mediaFields, props, items))}
        onClose={() => setMediaSortItems(null)}
      />
    );
  }

  return <>
    {orderedSections.map((section) => {
      const fields = manifest.fields.filter((field) => field.section === section);
      if (fields.length === 0) return null;
      const emptyMediaFields = fields.filter((field): field is MediaInspectorField => field.control === "media" && !getMediaAssetId(props[field.key]));
      return (
        <InspectorGroup title={sectionLabels[section]} defaultOpen={section === "content"} key={section}>
          {onPickMediaBatch && fields.filter((field) => field.control === "media").length > 1 && <button className="media-batch-button" type="button" disabled={emptyMediaFields.length === 0} onClick={() => void onPickMediaBatch(emptyMediaFields)}>{emptyMediaFields.length > 0 ? `批量填充空槽位（${emptyMediaFields.length}）…` : "素材槽位已填满"}</button>}
          {fields.map((field) => {
            const Wrapper = field.control === "media" ? "div" : "label";
            return (
            <Wrapper className={`field field-${field.control}`} key={field.key}>
              <span>{field.label}</span>
              <FieldControl
                field={field}
                value={props[field.key]}
                defaultValue={manifest.defaultProps[field.key]}
                assets={assets}
                onChange={(value) => onChange(field.key, value)}
                onPickMedia={() => onPickMedia(field as Extract<InspectorField, {control: "media"}>)}
                onRequestMediaSort={field.control === "media" && canSortMedia ? () => setMediaSortItems(occupiedMediaItems) : undefined}
              />
              {field.help && <small className="field-help">{field.help}</small>}
            </Wrapper>
          );})}
        </InspectorGroup>
      );
    })}
  </>;
};
