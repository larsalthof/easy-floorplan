import { LitElement, html, css, nothing, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { FloorplanCardEditor } from "./editor";
import type { HomeAssistant } from "./types";
import { getFloors, emptyConfig } from "./types";
import type { AreaFloorplanCardConfig } from "./area-types";
import { projectSourceForm } from "./area-editor-forms";
import { loadFloorplanSource, composeFloorplanSource } from "./floorplan-source";
import { sourceEditorView, sourceEditorSave, sourceEditorInsertion } from "./source-editor";
import { nearRoom } from "./room-overlap";

/** Owns source selection and serialization; the original editor is an unchanged child. */
@customElement("easy-floorplan-area-card-editor")
export class AreaFloorplanCardEditor extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private _raw?: AreaFloorplanCardConfig;
  @state() private _error?: string;
  @state() private _loading = false;
  private _catalog?: AreaFloorplanCardConfig;
  private _base?: AreaFloorplanCardConfig;
  private _view?: AreaFloorplanCardConfig;
  private _request = 0;
  private _editor = new FloorplanCardEditor();
  static styles = css`:host{display:block}.source{padding:16px;border:1px solid var(--divider-color);border-radius:8px;margin-bottom:12px}.fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}label{display:flex;flex-direction:column;gap:4px}input,select{font:inherit;color:var(--primary-text-color);background:var(--card-background-color);padding:8px}small{color:var(--secondary-text-color)}`;
  constructor() {
    super();
    this._editor.addEventListener("config-changed", e => this._saveCanvas(e as CustomEvent));
  }
  public setConfig(config: AreaFloorplanCardConfig): void {
    const sameSource = JSON.stringify(config.source) === JSON.stringify(this._raw?.source);
    this._raw = { ...structuredClone(config), type: "custom:easy-floorplan-area-card", source: config.source ?? { view: "" } };
    if (!sameSource) { ++this._request; this._base = undefined; this._catalog = undefined; this._view = undefined; this._error = undefined; this._loading = false; }
    if (this._base) this._materialize();
    else if (!this._loading) void this._load();
  }
  disconnectedCallback(): void { super.disconnectedCallback(); ++this._request; this._loading = false; }
  connectedCallback(): void { super.connectedCallback(); if (!this._base && !this._loading) void this._load(); }
  protected willUpdate(changed: PropertyValues): void {
    if (changed.has("hass")) {
      this._editor.hass = this.hass;
      if (!this._base && !this._loading && !this._error) void this._load();
    }
  }
  private async _load(): Promise<void> {
    if (!this.hass || !this._raw?.source?.view) return;
    const request = ++this._request, raw = this._raw;
    this._loading = true; this._error = undefined;
    try {
      const catalog = await loadFloorplanSource(this.hass, { type: raw.type,
        source: { ...raw.source!, floor_id: undefined, area_id: undefined } } as AreaFloorplanCardConfig);
      if (request !== this._request) return;
      this._catalog = catalog;
      this._base = composeFloorplanSource(catalog, { type: raw.type, source: { ...raw.source!, area_id: undefined } } as AreaFloorplanCardConfig);
      this._materialize();
    } catch (error) {
      if (request === this._request) this._error = error instanceof Error ? error.message : String(error);
    } finally { if (request === this._request) this._loading = false; }
  }
  private _materialize(): void {
    if (!this._base || !this._raw) return;
    this._view = { ...emptyConfig(this._raw.type), ...sourceEditorView(this._base, this._raw) };
    const config = { ...this._view, type: "custom:easy-floorplan-card" };
    delete config.source; delete config.areaOffset;
    for (const key of ["walls", "openings", "items", "texts", "furniture", "trackers", "areas"] as const) {
      if (!config[key]?.length) delete config[key];
    }
    this._editor.setConfig(config);
  }
  private _emit(): void {
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: structuredClone(this._raw) }, bubbles: true, composed: true }));
  }
  private _saveCanvas(event: CustomEvent): void {
    event.stopPropagation();
    if (!this._raw || !this._base || !this._view) return;
    const edited = structuredClone(event.detail.config) as AreaFloorplanCardConfig;
    edited.type = this._raw.type;
    edited.areaOffset = this._raw.areaOffset;
    const oldIds = new Set(getFloors(this._view).flatMap(f => f.items.map(i => i.id)));
    const area = getFloors(this._view).flatMap(f => f.areas).find(a => a.id === this._raw?.source?.area_id);
    if (area) for (const f of getFloors(edited)) for (const item of f.items) {
      if (!oldIds.has(item.id) && !nearRoom(item, area.points)) Object.assign(item, sourceEditorInsertion(this._view));
    }
    this._raw = sourceEditorSave(this._raw, this._base, this._view, edited);
    this._materialize();
    this._emit();
  }
  private _change(name: string, value: unknown): void {
    if (!this._raw) return;
    const form = projectSourceForm(this._raw, this._catalog, true);
    this.setConfig({ ...this._raw, ...form.toPatch({ ...form.data, [name]: value }) });
    this._emit();
  }
  protected render() {
    if (!this._raw) return nothing;
    const form = projectSourceForm(this._raw, this._catalog, true);
    return html`<section class="source"><h3>Source floorplan</h3><div class="fields">${form.fields.map(field => {
      const selector = field.selector as {select?: {options: {value:string;label:string}[]}; number?: {min?:number}};
      return html`<label>${field.label}${selector.select
        ? html`<select .value=${String(form.data[field.name] ?? "")} @change=${(e: Event) => this._change(field.name, (e.target as HTMLSelectElement).value)}>${selector.select.options.map(o => html`<option value=${o.value}>${o.label}</option>`)}</select>`
        : html`<input type=${selector.number ? "number" : "text"} min=${selector.number?.min ?? nothing} .value=${String(form.data[field.name] ?? "")} @change=${(e: Event) => {const value=(e.target as HTMLInputElement).value; this._change(field.name, selector.number && value !== "" ? Number(value) : value);}}>`}<small>${field.helper ?? ""}</small></label>`;
    })}</div><p>The shared drawing is read-only. Edit its geometry in the source card. Canvas width and height override this view’s framing only; remove those YAML overrides to restore automatic room fitting. Use the canvas below to add local devices and change this view’s appearance.</p>
    ${this._loading ? html`<p role="status">Loading source drawing…</p>` : nothing}
    ${this._error ? html`<p role="alert">${this._error}</p><button @click=${() => this._load()}>Retry source</button>` : nothing}</section>
    ${this._view ? this._editor : nothing}`;
  }
}
