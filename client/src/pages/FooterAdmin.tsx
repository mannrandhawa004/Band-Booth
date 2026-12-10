import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import FuzzyCritterFooter from "../footer/FuzzyCritterFooter";
import { ShapeIcon } from "../footer/shapeIcons";
import {
  EYE_STYLES,
  MAX_CRITTERS,
  MIN_CRITTERS,
  PALETTE_PRESETS,
  SHAPE_CATALOG,
  SHAPE_CATEGORIES,
  SIZE_MAX,
  SIZE_MIN,
  applyPalette,
  createDefaultFooterConfig,
  validateFooterConfig,
  type CritterConfig,
  type EyeStyle,
  type FooterConfig,
  type FooterPreset,
  type ShapeId,
} from "../../shared/footer-data.js";
import {
  deleteFooterPreset,
  fetchAdminFooterConfig,
  fetchFooterPresets,
  resetFooterConfig,
  saveFooterConfig,
  saveFooterPreset,
  FooterApiError,
} from "../utils/footerApi";
import "./FooterAdmin.css";

const EYE_LABELS: Record<EyeStyle, string> = {
  pills: "Pills — wide and glossy",
  short: "Short — friendly and quick",
  dashes: "Dashes — sleepy and cool",
  big: "Big — wide-open wonder",
};

const LIGHT_PREVIEW_VARS: CSSProperties = {
  ["--color-background" as string]: "oklch(1 0 0)",
  ["--color-foreground" as string]: "oklch(0.141 0.005 285.823)",
  ["--color-muted-foreground" as string]: "oklch(0.552 0.016 285.938)",
  ["--color-border" as string]: "oklch(0.92 0.004 286.32)",
  ["--color-primary" as string]: "oklch(0.21 0.006 285.885)",
};

const DARK_PREVIEW_VARS: CSSProperties = {
  ["--color-background" as string]: "oklch(0.141 0.005 285.823)",
  ["--color-foreground" as string]: "oklch(0.985 0 0)",
  ["--color-muted-foreground" as string]: "oklch(0.705 0.015 286.067)",
  ["--color-border" as string]: "oklch(1 0 0 / 12%)",
  ["--color-primary" as string]: "oklch(0.92 0.004 286.32)",
};

const QUICK_PAIRS: Array<[string, string]> = [
  ["#00b3c6", "#c4f5fb"],
  ["#6f5a80", "#cdb8dc"],
  ["#41726e", "#b5d8d3"],
  ["#a16073", "#efc7d2"],
  ["#40638c", "#c2d6ef"],
  ["#536b4c", "#cbdcc4"],
  ["#ffb703", "#ffe9ad"],
  ["#ff4d9d", "#ffd0e7"],
  ["#2b2b2b", "#d8d8d8"],
  ["#7b61ff", "#ddd5ff"],
];

function nextId(shape: ShapeId, critters: CritterConfig[]) {
  const used = new Set(critters.map((critter) => critter.id));
  let index = 1;
  while (used.has(`${shape}-${index}`)) index += 1;
  return `${shape}-${index}`;
}

function cloneCritter(critter: CritterConfig): CritterConfig {
  return { ...critter, colors: [...critter.colors] as [string, string] };
}

function RangeField({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="fa-range">
      <span className="fa-range-label">
        {label}
        <output>{format ? format(value) : value}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="fa-toggle">
      <span>
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <span className={`fa-switch${checked ? " is-on" : ""}`}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="fa-switch-track" aria-hidden="true">
          <span />
        </span>
      </span>
    </label>
  );
}

export default function FooterAdmin() {
  const defaults = useMemo(() => createDefaultFooterConfig(), []);
  const [config, setConfig] = useState<FooterConfig>(() => createDefaultFooterConfig());
  const [saved, setSaved] = useState<FooterConfig>(() => createDefaultFooterConfig());
  const [presets, setPresets] = useState<FooterPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [previewTheme, setPreviewTheme] = useState<"light" | "dark">("light");
  const [dropSignal, setDropSignal] = useState(0);
  const [openShapeFor, setOpenShapeFor] = useState<string | null>(null);
  const [presetTitle, setPresetTitle] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAdminFooterConfig(), fetchFooterPresets()])
      .then(([nextConfig, nextPresets]) => {
        if (cancelled) return;
        setConfig(nextConfig);
        setSaved(nextConfig);
        setPresets(nextPresets);
      })
      .catch((cause) => {
        if (cancelled) return;
        setError(
          cause instanceof FooterApiError
            ? cause.message
            : "We couldn't load the footer configuration.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const validation = useMemo(() => validateFooterConfig(config), [config]);
  const dirty = useMemo(
    () => JSON.stringify(config) !== JSON.stringify(saved),
    [config, saved],
  );

  function apply(next: FooterConfig | ((current: FooterConfig) => FooterConfig)) {
    setMessage("");
    setConfig(next);
  }

  function patch(update: Partial<FooterConfig>) {
    apply((current) => ({ ...current, ...update }));
  }

  function patchCritter(id: string, update: Partial<CritterConfig>) {
    apply((current) => ({
      ...current,
      critters: current.critters.map((critter) =>
        critter.id === id ? { ...critter, ...update } : critter,
      ),
    }));
  }

  function addCritter() {
    if (config.critters.length >= MAX_CRITTERS) return;
    const shape = SHAPE_CATALOG[config.critters.length % SHAPE_CATALOG.length];
    const pair = QUICK_PAIRS[config.critters.length % QUICK_PAIRS.length];
    const critter: CritterConfig = {
      id: nextId(shape.id, config.critters),
      shape: shape.id,
      label: shape.label,
      colors: [...pair],
      eyes: "pills",
      size: 1,
    };
    apply((current) => ({ ...current, critters: [...current.critters, critter] }));
    setOpenShapeFor(critter.id);
  }

  function removeCritter(id: string) {
    if (config.critters.length <= MIN_CRITTERS) return;
    apply((current) => ({
      ...current,
      critters: current.critters.filter((critter) => critter.id !== id),
    }));
  }

  function duplicateCritter(id: string) {
    if (config.critters.length >= MAX_CRITTERS) return;
    apply((current) => {
      const index = current.critters.findIndex((critter) => critter.id === id);
      if (index < 0) return current;
      const source = current.critters[index];
      const copy = {
        ...cloneCritter(source),
        id: nextId(source.shape, current.critters),
        label: source.label ? `${source.label} copy` : undefined,
      };
      const critters = [...current.critters];
      critters.splice(index + 1, 0, copy);
      return { ...current, critters };
    });
  }

  function moveCritter(id: string, delta: number) {
    apply((current) => {
      const index = current.critters.findIndex((critter) => critter.id === id);
      const target = index + delta;
      if (index < 0 || target < 0 || target >= current.critters.length) return current;
      const critters = [...current.critters];
      const [critter] = critters.splice(index, 1);
      critters.splice(target, 0, critter);
      return { ...current, critters };
    });
  }

  function changeShape(id: string, shapeId: ShapeId) {
    const shape = SHAPE_CATALOG.find((entry) => entry.id === shapeId);
    patchCritter(id, { shape: shapeId, label: shape?.label });
    setOpenShapeFor(null);
  }

  async function save() {
    setError("");
    setMessage("");
    if (!validation.ok) {
      setError(validation.errors.join(" "));
      return;
    }
    setBusy(true);
    try {
      const updated = await saveFooterConfig(validation.value);
      setConfig(updated);
      setSaved(updated);
      setMessage("Footer saved. The live site will use it on the next load.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't save the footer.");
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (!window.confirm("Reset the live footer to the studio defaults?")) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const fresh = await resetFooterConfig();
      setConfig(fresh);
      setSaved(fresh);
      setDropSignal((value) => value + 1);
      setMessage("Footer reset to the default critters and physics.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't reset the footer.");
    } finally {
      setBusy(false);
    }
  }

  async function addPreset() {
    setError("");
    setMessage("");
    if (!presetTitle.trim()) {
      setError("Give the preset a title first.");
      return;
    }
    if (!validation.ok) {
      setError(validation.errors.join(" "));
      return;
    }
    setBusy(true);
    try {
      const preset = await saveFooterPreset(presetTitle.trim(), validation.value.critters);
      setPresets((current) => [preset, ...current]);
      setPresetTitle("");
      setMessage(`Saved “${preset.title}” as a lineup preset.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't save the preset.");
    } finally {
      setBusy(false);
    }
  }

  function applyPreset(preset: FooterPreset) {
    apply((current) => ({
      ...current,
      critters: preset.critters.map(cloneCritter),
    }));
    setDropSignal((value) => value + 1);
    setMessage(`Applied “${preset.title}”. Save to publish it to the live footer.`);
  }

  async function removePreset(preset: FooterPreset) {
    if (!window.confirm(`Delete the “${preset.title}” preset?`)) return;
    setError("");
    setBusy(true);
    try {
      await deleteFooterPreset(preset.id);
      setPresets((current) => current.filter((entry) => entry.id !== preset.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't delete the preset.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="fa page-width" role="status">
        <p className="fa-loading">Loading the footer editor?</p>
      </div>
    );
  }

  return (
    <section className="fa page-width" aria-labelledby="footer-editor-heading">
      <header className="fa-head">
        <div>
          <p className="fa-eyebrow">Footer workshop</p>
          <h1 id="footer-editor-heading">3D critter footer</h1>
          <p className="fa-lede">
            Build a fuzzy lineup, choose its colours and physics, then save it straight to
            the live footer. Changes preview instantly below.
          </p>
        </div>
        <div className="fa-head-actions">
          <span className={`fa-dirty${dirty ? " is-dirty" : ""}`}>
            {dirty ? "Unsaved changes" : "Everything saved"}
          </span>
          <button type="button" className="button button-dark" onClick={reset} disabled={busy}>
            <Undo2 size={16} aria-hidden="true" /> Reset defaults
          </button>
          <button type="button" className="button button-coral" onClick={save} disabled={busy || !validation.ok}>
            <Save size={16} aria-hidden="true" /> {busy ? "Saving…" : "Save footer"}
          </button>
        </div>
      </header>

      {error && <p className="fa-alert" role="alert">{error}</p>}
      {message && <p className="fa-note" role="status">{message}</p>}
      {!validation.ok && (
        <ul className="fa-alert fa-alert-list">
          {validation.errors.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}

      <div className="fa-layout">
        <div className="fa-preview-col">
          <div className="fa-preview-toolbar">
            <span className="fa-preview-label">Live preview</span>
            <div className="fa-segmented" role="group" aria-label="Preview theme">
              <button
                type="button"
                className={previewTheme === "light" ? "is-active" : ""}
                aria-pressed={previewTheme === "light"}
                onClick={() => setPreviewTheme("light")}
              >
                Light
              </button>
              <button
                type="button"
                className={previewTheme === "dark" ? "is-active" : ""}
                aria-pressed={previewTheme === "dark"}
                onClick={() => setPreviewTheme("dark")}
              >
                Dark
              </button>
            </div>
            <button
              type="button"
              className="fa-redrop"
              onClick={() => setDropSignal((value) => value + 1)}
            >
              <RotateCcw size={15} aria-hidden="true" /> Re-drop
            </button>
          </div>

          <div className="fa-preview-frame">
            <div style={previewTheme === "dark" ? DARK_PREVIEW_VARS : LIGHT_PREVIEW_VARS}>
              <FuzzyCritterFooter
                wordmark={config.wordmark || "The Band Booth"}
                name={config.name || config.wordmark || "The Band Booth"}
                tagline={config.tagline}
                dropLabel={config.dropLabel}
                critters={config.critters}
                gravity={config.gravity}
                bounce={config.bounce}
                wind={config.wind}
                density={config.density}
                sound={config.sound}
                curve={config.curve}
                idleHops={config.idleHops}
                autoDrop
                dropSignal={dropSignal}
              />
            </div>
          </div>
          <p className="fa-preview-hint">
            Drag a critter to throw it, hover to part its fur, or give one a quick tap to
            make it hop. The eyes follow your pointer.
          </p>
        </div>

        <div className="fa-controls">
          <section className="fa-panel" aria-labelledby="fa-lineup">
            <div className="fa-panel-head">
              <div>
                <h2 id="fa-lineup">Shapes &amp; lineup</h2>
                <p>{config.critters.length} of {MAX_CRITTERS} critters in the drop.</p>
              </div>
              <button
                type="button"
                className="fa-mini-button"
                onClick={addCritter}
                disabled={config.critters.length >= MAX_CRITTERS}
              >
                <Plus size={15} aria-hidden="true" /> Add critter
              </button>
            </div>

            <div className="fa-critter-list">
              {config.critters.map((critter, index) => (
                <article className="fa-critter" key={critter.id}>
                  <div className="fa-critter-head">
                    <span className="fa-critter-index">{String(index + 1).padStart(2, "0")}</span>
                    <button
                      type="button"
                      className="fa-shape-trigger"
                      aria-expanded={openShapeFor === critter.id}
                      onClick={() =>
                        setOpenShapeFor((current) =>
                          current === critter.id ? null : critter.id,
                        )
                      }
                    >
                      <ShapeIcon shape={critter.shape} size={22} />
                      <span>{critter.label || SHAPE_CATALOG.find((entry) => entry.id === critter.shape)?.label}</span>
                      <ChevronDown
                        size={15}
                        aria-hidden="true"
                        className={openShapeFor === critter.id ? "is-flipped" : ""}
                      />
                    </button>
                    <div className="fa-critter-tools">
                      <button
                        type="button"
                        title="Move up"
                        aria-label="Move critter up"
                        onClick={() => moveCritter(critter.id, -1)}
                        disabled={index === 0}
                      >
                        <ChevronUp size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        title="Move down"
                        aria-label="Move critter down"
                        onClick={() => moveCritter(critter.id, 1)}
                        disabled={index === config.critters.length - 1}
                      >
                        <ChevronDown size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        title="Duplicate"
                        aria-label="Duplicate critter"
                        onClick={() => duplicateCritter(critter.id)}
                        disabled={config.critters.length >= MAX_CRITTERS}
                      >
                        <Copy size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        title="Remove"
                        aria-label="Remove critter"
                        onClick={() => removeCritter(critter.id)}
                        disabled={config.critters.length <= MIN_CRITTERS}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {openShapeFor === critter.id && (
                    <div className="fa-shape-picker">
                      {SHAPE_CATEGORIES.map((category) => (
                        <div key={category} className="fa-shape-group">
                          <p>{category}</p>
                          <div className="fa-shape-grid">
                            {SHAPE_CATALOG.filter((entry) => entry.category === category).map((entry) => (
                              <button
                                key={entry.id}
                                type="button"
                                className={critter.shape === entry.id ? "is-active" : ""}
                                aria-pressed={critter.shape === entry.id}
                                onClick={() => changeShape(critter.id, entry.id)}
                              >
                                <ShapeIcon shape={entry.id} size={26} />
                                <span>{entry.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="fa-critter-body">
                    <div className="fa-colors">
                      <label className="fa-color">
                        <span>Root</span>
                        <span className="fa-color-row">
                          <input
                            type="color"
                            value={/^#[0-9a-fA-F]{6}$/.test(critter.colors[0]) ? critter.colors[0] : "#000000"}
                            onChange={(event) =>
                              patchCritter(critter.id, {
                                colors: [event.target.value, critter.colors[1]],
                              })
                            }
                            aria-label={`${critter.label || critter.shape} root colour`}
                          />
                          <input
                            type="text"
                            value={critter.colors[0]}
                            maxLength={7}
                            spellCheck={false}
                            aria-invalid={!/^#[0-9a-fA-F]{6}$/.test(critter.colors[0])}
                            onChange={(event) =>
                              patchCritter(critter.id, {
                                colors: [event.target.value, critter.colors[1]],
                              })
                            }
                          />
                        </span>
                      </label>
                      <label className="fa-color">
                        <span>Tip</span>
                        <span className="fa-color-row">
                          <input
                            type="color"
                            value={/^#[0-9a-fA-F]{6}$/.test(critter.colors[1]) ? critter.colors[1] : "#ffffff"}
                            onChange={(event) =>
                              patchCritter(critter.id, {
                                colors: [critter.colors[0], event.target.value],
                              })
                            }
                            aria-label={`${critter.label || critter.shape} tip colour`}
                          />
                          <input
                            type="text"
                            value={critter.colors[1]}
                            maxLength={7}
                            spellCheck={false}
                            aria-invalid={!/^#[0-9a-fA-F]{6}$/.test(critter.colors[1])}
                            onChange={(event) =>
                              patchCritter(critter.id, {
                                colors: [critter.colors[0], event.target.value],
                              })
                            }
                          />
                        </span>
                      </label>
                    </div>

                    <div className="fa-swatches" aria-label="Quick colour pairs">
                      {QUICK_PAIRS.map((pair) => (
                        <button
                          key={pair[0] + pair[1]}
                          type="button"
                          className="fa-swatch"
                          title={`Use ${pair[0]} to ${pair[1]}`}
                          aria-label={`Use ${pair[0]} to ${pair[1]}`}
                          style={{ background: `linear-gradient(135deg, ${pair[0]}, ${pair[1]})` }}
                          onClick={() =>
                            patchCritter(critter.id, { colors: [...pair] as [string, string] })
                          }
                        />
                      ))}
                    </div>

                    <div className="fa-critter-fields">
                      <label className="fa-select">
                        <span>Eyes</span>
                        <select
                          value={critter.eyes}
                          onChange={(event) =>
                            patchCritter(critter.id, { eyes: event.target.value as EyeStyle })
                          }
                        >
                          {EYE_STYLES.map((style) => (
                            <option key={style} value={style}>
                              {EYE_LABELS[style]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <RangeField
                        label="Size"
                        value={critter.size}
                        min={SIZE_MIN}
                        max={SIZE_MAX}
                        step={0.05}
                        format={(value) => `${value.toFixed(2)}×`}
                        onChange={(value) => patchCritter(critter.id, { size: value })}
                      />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="fa-panel" aria-labelledby="fa-palettes">
            <div className="fa-panel-head">
              <div>
                <h2 id="fa-palettes">Palette presets</h2>
                <p>Recolour the whole lineup in one click.</p>
              </div>
            </div>
            <div className="fa-palette-list">
              {PALETTE_PRESETS.map((palette) => (
                <button
                  key={palette.id}
                  type="button"
                  className="fa-palette"
                  onClick={() =>
                    apply((current) => ({
                      ...current,
                      critters: applyPalette(current.critters, palette.colors),
                    }))
                  }
                >
                  <span className="fa-palette-dots" aria-hidden="true">
                    {palette.colors.map((colors) => (
                      <span key={colors[0] + colors[1]} style={{ background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})` }} />
                    ))}
                  </span>
                  <span>{palette.title}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="fa-panel" aria-labelledby="fa-copy">
            <div className="fa-panel-head">
              <div>
                <h2 id="fa-copy">Footer text</h2>
                <p>The wordmark auto-fits the footer width.</p>
              </div>
            </div>
            <div className="fa-fields">
              <label className="fa-input">
                <span>Wordmark</span>
                <input
                  type="text"
                  value={config.wordmark}
                  maxLength={60}
                  onChange={(event) => patch({ wordmark: event.target.value })}
                />
              </label>
              <label className="fa-input">
                <span>Brand name</span>
                <input
                  type="text"
                  value={config.name}
                  maxLength={80}
                  onChange={(event) => patch({ name: event.target.value })}
                />
              </label>
              <label className="fa-input fa-input--wide">
                <span>Tagline</span>
                <input
                  type="text"
                  value={config.tagline}
                  maxLength={140}
                  onChange={(event) => patch({ tagline: event.target.value })}
                />
              </label>
              <label className="fa-input">
                <span>Drop button label</span>
                <input
                  type="text"
                  value={config.dropLabel}
                  maxLength={40}
                  onChange={(event) => patch({ dropLabel: event.target.value })}
                />
              </label>
            </div>
          </section>

          <section className="fa-panel" aria-labelledby="fa-physics">
            <div className="fa-panel-head">
              <div>
                <h2 id="fa-physics">Physics &amp; motion</h2>
                <p>Tune how the critters fall, bounce, and float.</p>
              </div>
            </div>
            <div className="fa-physics">
              <RangeField
                label="Gravity"
                value={config.gravity}
                min={200}
                max={3000}
                step={10}
                format={(value) => `${value}`}
                onChange={(value) => patch({ gravity: Math.round(value) })}
              />
              <RangeField
                label="Bounce"
                value={config.bounce}
                min={0}
                max={0.95}
                step={0.01}
                format={(value) => value.toFixed(2)}
                onChange={(value) => patch({ bounce: value })}
              />
              <RangeField
                label="Wind"
                value={config.wind}
                min={0}
                max={1.5}
                step={0.05}
                format={(value) => value.toFixed(2)}
                onChange={(value) => patch({ wind: value })}
              />
              <RangeField
                label="Fur density"
                value={config.density}
                min={0.2}
                max={2}
                step={0.1}
                format={(value) => `${Math.round(value * 100)}%`}
                onChange={(value) => patch({ density: value })}
              />
            </div>
            <div className="fa-toggles">
              <Toggle
                label="Sound effects"
                hint="Soft blips on grab, hop, and landing."
                checked={config.sound}
                onChange={(value) => patch({ sound: value })}
              />
              <Toggle
                label="Scroll arc"
                hint="Bend the wordmark as the footer enters."
                checked={config.curve}
                onChange={(value) => patch({ curve: value })}
              />
              <Toggle
                label="Idle hops"
                hint="Occasional happy hops while resting."
                checked={config.idleHops}
                onChange={(value) => patch({ idleHops: value })}
              />
            </div>
          </section>

          <section className="fa-panel" aria-labelledby="fa-presets">
            <div className="fa-panel-head">
              <div>
                <h2 id="fa-presets">Saved presets</h2>
                <p>Reusable lineups of shapes, colours, eyes, and sizes.</p>
              </div>
            </div>
            <div className="fa-preset-save">
              <input
                type="text"
                value={presetTitle}
                maxLength={80}
                placeholder="e.g. Neon rehearsal"
                aria-label="Preset title"
                onChange={(event) => setPresetTitle(event.target.value)}
              />
              <button type="button" className="button button-dark" onClick={addPreset} disabled={busy}>
                <Plus size={15} aria-hidden="true" /> Save preset
              </button>
            </div>
            {presets.length === 0 ? (
              <p className="fa-empty">No presets yet. Save a lineup to reuse it later.</p>
            ) : (
              <ul className="fa-preset-list">
                {presets.map((preset) => (
                  <li key={preset.id}>
                    <span className="fa-preset-swatches" aria-hidden="true">
                      {preset.critters.slice(0, 6).map((critter, index) => (
                        <span
                          key={`${critter.id}-${index}`}
                          style={{ background: `linear-gradient(135deg, ${critter.colors[0]}, ${critter.colors[1]})` }}
                        />
                      ))}
                    </span>
                    <span className="fa-preset-copy">
                      <strong>{preset.title}</strong>
                      <small>
                        {preset.critters.length} critters · {new Date(preset.createdAt).toLocaleDateString()}
                      </small>
                    </span>
                    <button type="button" className="fa-mini-button" onClick={() => applyPreset(preset)}>
                      Apply
                    </button>
                    <button
                      type="button"
                      className="fa-icon-button"
                      aria-label={`Delete ${preset.title}`}
                      onClick={() => removePreset(preset)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="fa-actions">
            <span className={`fa-dirty${dirty ? " is-dirty" : ""}`}>
              {dirty ? "You have unsaved changes." : `Defaults available: ${defaults.critters.length} critters.`}
            </span>
            <button type="button" className="button button-coral" onClick={save} disabled={busy || !validation.ok}>
              <Save size={16} aria-hidden="true" /> {busy ? "Saving…" : "Save footer"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
