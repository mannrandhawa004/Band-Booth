import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { RotateCcw, Undo2 } from "lucide-react";
import FuzzyCritterFooter from "../footer/FuzzyCritterFooter";
import { ShapeIcon } from "../footer/shapeIcons";
import {
  PALETTE_PRESETS,
  applyPalette,
  createDefaultFooterConfig,
  type CritterConfig,
} from "../../shared/footer-data.js";
import {
  applyFooterColors,
  resetFooterColors,
  setFooterColor,
  setFooterColors,
  useFooterColors,
} from "../footer/footerColors";
import "./FooterAdmin.css";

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

const HEX = /^#[0-9a-fA-F]{6}$/;

function ColorField({
  label,
  ariaLabel,
  value,
  onChange,
}: {
  label: string;
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const valid = HEX.test(draft);

  return (
    <label className="fa-color">
      <span>{label}</span>
      <span className="fa-color-row">
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-label={ariaLabel}
        />
        <input
          type="text"
          value={draft}
          maxLength={7}
          spellCheck={false}
          aria-invalid={!valid}
          aria-label={`${ariaLabel} hex value`}
          onChange={(event) => {
            const next = event.target.value;
            setDraft(next);
            if (HEX.test(next)) onChange(next);
          }}
        />
      </span>
    </label>
  );
}

export default function FooterAdmin() {
  const defaults = useMemo(() => createDefaultFooterConfig(), []);
  const overrides = useFooterColors();
  const critters = useMemo(
    () => applyFooterColors(defaults.critters, overrides),
    [defaults, overrides],
  );
  const [previewTheme, setPreviewTheme] = useState<"light" | "dark">("light");
  const [dropSignal, setDropSignal] = useState(0);

  function updateColor(critter: CritterConfig, index: 0 | 1, value: string) {
    const colors: [string, string] = [critter.colors[0], critter.colors[1]];
    colors[index] = value.toLowerCase();
    setFooterColor(critter.id, colors);
  }

  function applyPresetColors(colors: Array<[string, string]>) {
    const next: Record<string, [string, string]> = {};
    for (const critter of applyPalette(defaults.critters, colors)) {
      next[critter.id] = [critter.colors[0], critter.colors[1]];
    }
    setFooterColors(next);
    setDropSignal((value) => value + 1);
  }

  function resetColors() {
    if (!window.confirm("Reset all critter colours to the studio defaults?")) return;
    resetFooterColors();
    setDropSignal((value) => value + 1);
  }

  return (
    <section className="fa page-width" aria-labelledby="footer-editor-heading">
      <header className="fa-head">
        <div>
          <p className="fa-eyebrow">Footer workshop</p>
          <h1 id="footer-editor-heading">3D critter footer</h1>
          <p className="fa-lede">
            The nine critters are fixed. Recolour each one below — changes are stored in
            this browser and appear on the live footer instantly.
          </p>
        </div>
        <div className="fa-head-actions">
          <span className="fa-dirty">Saved in this browser</span>
          <button type="button" className="button button-dark" onClick={resetColors}>
            <Undo2 size={16} aria-hidden="true" /> Reset colours
          </button>
        </div>
      </header>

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
                wordmark={defaults.wordmark}
                name={defaults.name}
                tagline={defaults.tagline}
                dropLabel={defaults.dropLabel}
                critters={critters}
                gravity={defaults.gravity}
                bounce={defaults.bounce}
                wind={defaults.wind}
                density={defaults.density}
                sound={defaults.sound}
                curve={defaults.curve}
                idleHops={defaults.idleHops}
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
                <h2 id="fa-lineup">Shapes &amp; colours</h2>
                <p>Nine fixed critters — colours only.</p>
              </div>
            </div>

            <div className="fa-critter-list">
              {critters.map((critter, index) => (
                <article className="fa-critter" key={critter.id}>
                  <div className="fa-critter-head">
                    <span className="fa-critter-index">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="fa-shape-trigger">
                      <ShapeIcon shape={critter.shape} size={22} />
                      <span>{critter.label || critter.shape}</span>
                    </div>
                  </div>

                  <div className="fa-critter-body">
                    <div className="fa-colors">
                      <ColorField
                        label="Root"
                        ariaLabel={`${critter.label || critter.shape} root colour`}
                        value={critter.colors[0]}
                        onChange={(value) => updateColor(critter, 0, value)}
                      />
                      <ColorField
                        label="Tip"
                        ariaLabel={`${critter.label || critter.shape} tip colour`}
                        value={critter.colors[1]}
                        onChange={(value) => updateColor(critter, 1, value)}
                      />
                    </div>

                    <div className="fa-swatches" aria-label="Quick colour pairs">
                      {QUICK_PAIRS.map((pair) => (
                        <button
                          key={pair[0] + pair[1]}
                          type="button"
                          className="fa-swatch"
                          title={`Use ${pair[0]} to ${pair[1]}`}
                          aria-label={`Use ${pair[0]} to ${pair[1]}`}
                          style={{
                            background: `linear-gradient(135deg, ${pair[0]}, ${pair[1]})`,
                          }}
                          onClick={() =>
                            setFooterColor(critter.id, [...pair] as [string, string])
                          }
                        />
                      ))}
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
                <p>Recolour all nine critters in one click.</p>
              </div>
            </div>
            <div className="fa-palette-list">
              {PALETTE_PRESETS.map((palette) => (
                <button
                  key={palette.id}
                  type="button"
                  className="fa-palette"
                  onClick={() => applyPresetColors(palette.colors)}
                >
                  <span className="fa-palette-dots" aria-hidden="true">
                    {palette.colors.map((colors) => (
                      <span
                        key={colors[0] + colors[1]}
                        style={{
                          background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`,
                        }}
                      />
                    ))}
                  </span>
                  <span>{palette.title}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
