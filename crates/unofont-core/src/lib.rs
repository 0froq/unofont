//! unofont-core: OpenType table compiler exposed as a small WASM ABI.
//!
//! Entry points:
//! - `unofont_inspect(fontPtr, fontLen) -> status`: returns FontInfo JSON.
//! - `unofont_extract(fontPtr, fontLen) -> status`: returns GSUB/COLR/CPAL JSON.
//! - `unofont_compile(inputPtr, inputLen) -> status`: input is
//!   `[u32 jsonLen][json][font bytes]`, returns compiled TTF bytes.
//! Result is read via `unofont_result_ptr` / `unofont_result_len`.

use std::cell::RefCell;
use std::collections::BTreeMap;

use font_types::{F2Dot14, Tag};
use kurbo::{Affine, BezPath};
use read_fonts::tables::cmap::CmapSubtable;
use read_fonts::tables::gsub::{
    LigatureSubst as ReadLigatureSubst, ReverseChainSingleSubst as ReadReverseChainSingleSubst,
    SingleSubst as ReadSingleSubst, SubstitutionSubtables,
};
use read_fonts::tables::layout::{
    ChainedSequenceContext as ReadChainedSequenceContext, CoverageTable as ReadCoverageTable,
};
use read_fonts::tables::loca::LocaGlyph;
use read_fonts::{FontRef, ReadError, TableProvider};
use serde::{Deserialize, Serialize};
use write_fonts::from_obj::{FromTableRef, ToOwnedTable};
use write_fonts::tables::colr::{BaseGlyph, Colr, Layer};
use write_fonts::tables::glyf::{
    Anchor, Bbox, Component, ComponentFlags, CompositeGlyph, GlyfLocaBuilder, Glyph, SimpleGlyph,
    Transform,
};
use write_fonts::tables::gpos::{
    Gpos as WriteGpos, PositionLookup, PositionLookupList, SinglePos, ValueRecord,
};
use write_fonts::tables::gsub::builders::LigatureSubBuilder;
use write_fonts::tables::gsub::{
    Gsub, ReverseChainSingleSubstFormat1, SubstitutionChainContext, SubstitutionLookup,
};
use write_fonts::tables::gvar::{
    GlyphDelta, GlyphDeltas, GlyphVariations, Gvar as WriteGvar, Tent,
};
use write_fonts::tables::head::Head;
use write_fonts::tables::hhea::Hhea;
use write_fonts::tables::hmtx::{Hmtx, LongMetric};
use write_fonts::tables::layout::builders::Builder as SubtableBuilder;
use write_fonts::tables::layout::{
    ChainedSequenceContext, ChainedSequenceContextFormat3, CoverageTable, Feature, FeatureList,
    FeatureRecord, LangSys, Lookup, LookupFlag, LookupList, Script, ScriptList, ScriptRecord,
    SequenceLookupRecord,
};
use write_fonts::tables::maxp::Maxp;
use write_fonts::tables::post::Post as WritePost;
use write_fonts::tables::variations::ivs_builder::VariationStoreBuilder;
use write_fonts::types::{FWord, GlyphId16, UfWord, Version16Dot16};
use write_fonts::FontBuilder;

thread_local! {
    static RESULT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

fn set_result(status: i32, data: Vec<u8>) -> i32 {
    RESULT.with(|r| *r.borrow_mut() = data);
    status
}

#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let mut v = Vec::<u8>::with_capacity(len);
    let ptr = v.as_mut_ptr();
    std::mem::forget(v);
    ptr
}

/// # Safety
/// `ptr` must come from `alloc(len)`.
#[no_mangle]
pub unsafe extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    if !ptr.is_null() {
        drop(unsafe { Vec::from_raw_parts(ptr, 0, len) });
    }
}

#[no_mangle]
pub extern "C" fn unofont_result_ptr() -> *const u8 {
    RESULT.with(|r| r.borrow().as_ptr())
}

#[no_mangle]
pub extern "C" fn unofont_result_len() -> usize {
    RESULT.with(|r| r.borrow().len())
}

#[derive(Serialize)]
struct AxisInfo {
    tag: String,
    min: f32,
    #[serde(rename = "default")]
    default_value: f32,
    max: f32,
}

#[derive(Serialize)]
struct FontInfo {
    units_per_em: u16,
    ascender: i16,
    descender: i16,
    glyph_count: u16,
    advances: Vec<u16>,
    cmap: Vec<(u32, u16)>,
    weight: u16,
    italic: bool,
    axes: Vec<AxisInfo>,
}

fn font_info(bytes: &[u8]) -> Result<FontInfo, String> {
    let font = FontRef::new(bytes).map_err(|e| format!("invalid font: {e}"))?;
    if font.glyf().is_err() {
        return Err("only TrueType (glyf) fonts are supported in this MVP".into());
    }
    let head = font.head().map_err(|e| format!("missing head: {e}"))?;
    let hhea = font.hhea().map_err(|e| format!("missing hhea: {e}"))?;
    let maxp = font.maxp().map_err(|e| format!("missing maxp: {e}"))?;
    let hmtx = font.hmtx().map_err(|e| format!("missing hmtx: {e}"))?;
    let num_glyphs = maxp.num_glyphs();
    let mut advances = Vec::with_capacity(num_glyphs as usize);
    for gid in 0..num_glyphs {
        advances.push(
            hmtx.advance(read_fonts::types::GlyphId::new(gid as u32))
                .unwrap_or(0),
        );
    }
    let cmap = font.cmap().map_err(|e| format!("missing cmap: {e}"))?;
    let mut has_full = false;
    for i in 0..cmap.encoding_records().len() {
        if matches!(
            cmap.subtable(i as u16),
            Ok(CmapSubtable::Format12(_)) | Ok(CmapSubtable::Format13(_))
        ) {
            has_full = true;
            break;
        }
    }
    let mut entries = Vec::new();
    let max_cp = if has_full { 0x10FFFF } else { 0xFFFF };
    for cp in 0..=max_cp {
        if let Some(gid) = cmap.map_codepoint(cp) {
            entries.push((cp, gid.to_u32() as u16));
        }
    }
    let weight = font.os2().map(|os2| os2.us_weight_class()).unwrap_or(400);
    let italic = (head.mac_style().bits() & 0x02) != 0
        || font
            .os2()
            .map(|os2| (os2.fs_selection().bits() & 0x0001) != 0)
            .unwrap_or(false);
    let mut axes = Vec::new();
    if let Ok(fvar) = font.fvar() {
        if let Ok(records) = fvar.axes() {
            for axis in records {
                axes.push(AxisInfo {
                    tag: axis.axis_tag().to_string(),
                    min: axis.min_value().to_f32(),
                    default_value: axis.default_value().to_f32(),
                    max: axis.max_value().to_f32(),
                });
            }
        }
    }
    Ok(FontInfo {
        units_per_em: head.units_per_em(),
        ascender: hhea.ascender().to_i16(),
        descender: hhea.descender().to_i16(),
        glyph_count: num_glyphs,
        advances,
        cmap: entries,
        weight,
        italic,
        axes,
    })
}

#[no_mangle]
pub unsafe extern "C" fn unofont_inspect(ptr: *const u8, len: usize) -> i32 {
    let bytes = unsafe { std::slice::from_raw_parts(ptr, len) };
    match font_info(bytes) {
        Ok(info) => match serde_json::to_vec(&info) {
            Ok(json) => set_result(0, json),
            Err(e) => set_result(1, format!("serialize error: {e}").into_bytes()),
        },
        Err(e) => set_result(1, e.into_bytes()),
    }
}

#[derive(Serialize)]
struct ExtractedFont {
    features: Vec<ExtractedFeature>,
    lookups: Vec<ExtractedLookup>,
    colr: Vec<ExtractedColr>,
    cpal: Vec<Vec<PaletteColor>>,
}

#[derive(Serialize)]
struct ExtractedFeature {
    tag: String,
    lookups: Vec<ExtractedLookup>,
}

#[derive(Serialize, Clone)]
struct ExtractedLookup {
    index: u16,
    #[serde(rename = "type")]
    lookup_type: u16,
    subtables: Vec<ExtractedSubtable>,
}

#[derive(Serialize, Clone)]
#[serde(tag = "kind", rename_all = "lowercase")]
enum ExtractedSubtable {
    Single {
        map: Vec<(u32, u32)>,
    },
    Ligature {
        rules: Vec<ExtractedLigatureRule>,
    },
    Chain {
        input: Vec<Vec<u32>>,
        backtrack: Vec<Vec<u32>>,
        lookahead: Vec<Vec<u32>>,
        substitutions: Vec<ExtractedSubstitution>,
    },
    Reverse {
        input: Vec<u32>,
        backtrack: Vec<Vec<u32>>,
        lookahead: Vec<Vec<u32>>,
        map: Vec<(u32, u32)>,
    },
}

#[derive(Serialize, Clone)]
struct ExtractedLigatureRule {
    input: Vec<u32>,
    to: u32,
}

#[derive(Serialize, Clone)]
struct ExtractedSubstitution {
    index: u16,
    lookup: u16,
}

#[derive(Serialize)]
struct ExtractedColr {
    glyph: u32,
    layers: Vec<(u32, u16)>,
}

fn read_coverage_glyphs(coverage: ReadCoverageTable<'_>) -> Vec<u32> {
    coverage.iter().map(|g| g.to_u32()).collect()
}

fn read_coverage_lists<'a, I>(coverages: I) -> Vec<Vec<u32>>
where
    I: IntoIterator<Item = Result<ReadCoverageTable<'a>, ReadError>>,
{
    coverages
        .into_iter()
        .filter_map(|coverage| coverage.ok())
        .map(read_coverage_glyphs)
        .collect()
}

fn extract_single_subtables<'a, I>(subtables: I) -> Vec<ExtractedSubtable>
where
    I: IntoIterator<Item = Result<ReadSingleSubst<'a>, ReadError>>,
{
    let mut out = Vec::new();
    for subtable in subtables.into_iter().filter_map(|s| s.ok()) {
        let mut map = Vec::new();
        match subtable {
            ReadSingleSubst::Format1(t) => {
                if let Ok(coverage) = t.coverage() {
                    let delta = t.delta_glyph_id() as i64;
                    for glyph in read_coverage_glyphs(coverage) {
                        let to = (glyph as i64 + delta).rem_euclid(65536) as u32;
                        map.push((glyph, to));
                    }
                }
            }
            ReadSingleSubst::Format2(t) => {
                if let Ok(coverage) = t.coverage() {
                    let from = read_coverage_glyphs(coverage);
                    let to: Vec<u32> = t
                        .substitute_glyph_ids()
                        .iter()
                        .map(|g| g.get().to_u32())
                        .collect();
                    for (from, to) in from.into_iter().zip(to) {
                        map.push((from, to));
                    }
                }
            }
            _ => {}
        }
        out.push(ExtractedSubtable::Single { map });
    }
    out
}

fn extract_ligature_subtables<'a, I>(subtables: I) -> Vec<ExtractedSubtable>
where
    I: IntoIterator<Item = Result<ReadLigatureSubst<'a>, ReadError>>,
{
    let mut out = Vec::new();
    for subtable in subtables.into_iter().filter_map(|s| s.ok()) {
        let ReadLigatureSubst::Format1(t) = subtable else {
            continue;
        };
        let Ok(coverage) = t.coverage() else {
            continue;
        };
        let first_glyphs = read_coverage_glyphs(coverage);
        let mut rules = Vec::new();
        for (set_index, ligature_set) in t.ligature_sets().iter().enumerate() {
            let Ok(ligature_set) = ligature_set else {
                continue;
            };
            let Some(first) = first_glyphs.get(set_index).copied() else {
                continue;
            };
            for ligature in ligature_set.ligatures().iter() {
                let Ok(ligature) = ligature else {
                    continue;
                };
                let mut input = Vec::with_capacity(1 + ligature.component_glyph_ids().len());
                input.push(first);
                for component in ligature.component_glyph_ids() {
                    input.push(component.get().to_u32());
                }
                rules.push(ExtractedLigatureRule {
                    input,
                    to: ligature.ligature_glyph().to_u32(),
                });
            }
        }
        out.push(ExtractedSubtable::Ligature { rules });
    }
    out
}

fn extract_chain_subtables<'a, I>(subtables: I) -> Vec<ExtractedSubtable>
where
    I: IntoIterator<Item = Result<ReadChainedSequenceContext<'a>, ReadError>>,
{
    let mut out = Vec::new();
    for subtable in subtables.into_iter().filter_map(|s| s.ok()) {
        let ReadChainedSequenceContext::Format3(t) = subtable else {
            continue;
        };
        let backtrack = read_coverage_lists(t.backtrack_coverages().iter());
        let input = read_coverage_lists(t.input_coverages().iter());
        let lookahead = read_coverage_lists(t.lookahead_coverages().iter());
        let substitutions = t
            .seq_lookup_records()
            .iter()
            .map(|record| ExtractedSubstitution {
                index: record.sequence_index(),
                lookup: record.lookup_list_index(),
            })
            .collect();
        out.push(ExtractedSubtable::Chain {
            input,
            backtrack,
            lookahead,
            substitutions,
        });
    }
    out
}

fn extract_reverse_subtables<'a, I>(subtables: I) -> Vec<ExtractedSubtable>
where
    I: IntoIterator<Item = Result<ReadReverseChainSingleSubst<'a>, ReadError>>,
{
    let mut out = Vec::new();
    for subtable in subtables.into_iter().filter_map(|s| s.ok()) {
        let ReadReverseChainSingleSubst::Format1(t) = subtable else {
            continue;
        };
        let Ok(coverage) = t.coverage() else {
            continue;
        };
        let input = read_coverage_glyphs(coverage);
        let to: Vec<u32> = t
            .substitute_glyph_ids()
            .iter()
            .map(|g| g.get().to_u32())
            .collect();
        let map = input.iter().copied().zip(to).collect();
        let backtrack = read_coverage_lists(t.backtrack_coverages().iter());
        let lookahead = read_coverage_lists(t.lookahead_coverages().iter());
        out.push(ExtractedSubtable::Reverse {
            input,
            backtrack,
            lookahead,
            map,
        });
    }
    out
}

fn extract_gsub(font: &FontRef<'_>) -> (Vec<ExtractedFeature>, Vec<ExtractedLookup>) {
    let Ok(gsub) = font.gsub() else {
        return (Vec::new(), Vec::new());
    };
    let Ok(feature_list) = gsub.feature_list() else {
        return (Vec::new(), Vec::new());
    };
    let Ok(lookup_list) = gsub.lookup_list() else {
        return (Vec::new(), Vec::new());
    };
    let lookup_offsets = lookup_list.lookups();
    let mut all_lookups = Vec::with_capacity(lookup_offsets.len());
    for index in 0..lookup_offsets.len() {
        let Ok(lookup) = lookup_offsets.get(index) else {
            continue;
        };
        let lookup_type = lookup.lookup_type();
        let subtables = match lookup.subtables() {
            Ok(SubstitutionSubtables::Single(s)) => extract_single_subtables(s.iter()),
            Ok(SubstitutionSubtables::Ligature(s)) => extract_ligature_subtables(s.iter()),
            Ok(SubstitutionSubtables::ChainContextual(s)) => extract_chain_subtables(s.iter()),
            Ok(SubstitutionSubtables::Reverse(s)) => extract_reverse_subtables(s.iter()),
            _ => Vec::new(),
        };
        all_lookups.push(ExtractedLookup {
            index: index as u16,
            lookup_type,
            subtables,
        });
    }
    let feature_data = feature_list.offset_data();
    let mut features = Vec::new();
    for record in feature_list.feature_records() {
        let Ok(feature) = record.feature(feature_data) else {
            continue;
        };
        let mut feature_lookups = Vec::new();
        for lookup_index in feature.lookup_list_indices() {
            let index = lookup_index.get();
            if let Some(lookup) = all_lookups.get(index as usize) {
                feature_lookups.push(lookup.clone());
            }
        }
        features.push(ExtractedFeature {
            tag: record.feature_tag().to_string(),
            lookups: feature_lookups,
        });
    }
    (features, all_lookups)
}

fn extract_colr(font: &FontRef<'_>) -> Vec<ExtractedColr> {
    let Ok(colr) = font.colr() else {
        return Vec::new();
    };
    let Some(Ok(base_records)) = colr.base_glyph_records() else {
        return Vec::new();
    };
    let layers = colr.layer_records().and_then(|records| records.ok());
    let mut out = Vec::with_capacity(base_records.len());
    for record in base_records {
        let start = record.first_layer_index() as usize;
        let count = record.num_layers() as usize;
        let mut glyph_layers = Vec::with_capacity(count);
        if let Some(layers) = layers {
            if let Some(slice) = layers.get(start..start.saturating_add(count)) {
                for layer in slice {
                    glyph_layers.push((layer.glyph_id().to_u32(), layer.palette_index()));
                }
            }
        }
        out.push(ExtractedColr {
            glyph: record.glyph_id().to_u32(),
            layers: glyph_layers,
        });
    }
    out
}

fn extract_cpal(font: &FontRef<'_>) -> Vec<Vec<PaletteColor>> {
    let Ok(cpal) = font.cpal() else {
        return Vec::new();
    };
    let Some(Ok(records)) = cpal.color_records_array() else {
        return Vec::new();
    };
    let entry_count = cpal.num_palette_entries() as usize;
    let indices = cpal.color_record_indices();
    let mut palettes = Vec::with_capacity(cpal.num_palettes() as usize);
    for palette_index in 0..cpal.num_palettes() as usize {
        let start = indices
            .get(palette_index)
            .map(|value| value.get() as usize)
            .unwrap_or(palette_index * entry_count);
        let mut palette = Vec::with_capacity(entry_count);
        for record in records.iter().skip(start).take(entry_count) {
            palette.push(PaletteColor {
                r: record.red(),
                g: record.green(),
                b: record.blue(),
                a: record.alpha(),
            });
        }
        palettes.push(palette);
    }
    palettes
}

fn font_extract(bytes: &[u8]) -> Result<ExtractedFont, String> {
    let font = FontRef::new(bytes).map_err(|e| format!("invalid font: {e}"))?;
    let (features, lookups) = extract_gsub(&font);
    Ok(ExtractedFont {
        features,
        lookups,
        colr: extract_colr(&font),
        cpal: extract_cpal(&font),
    })
}

#[no_mangle]
pub unsafe extern "C" fn unofont_extract(ptr: *const u8, len: usize) -> i32 {
    let bytes = unsafe { std::slice::from_raw_parts(ptr, len) };
    match font_extract(bytes) {
        Ok(info) => match serde_json::to_vec(&info) {
            Ok(json) => set_result(0, json),
            Err(e) => set_result(1, format!("serialize error: {e}").into_bytes()),
        },
        Err(e) => set_result(1, e.into_bytes()),
    }
}

#[derive(Deserialize)]
struct CompilePlan {
    #[serde(default)]
    single_lookups: Vec<SingleLookupPlan>,
    #[serde(default)]
    chain_rules: Vec<ChainRulePlan>,
    #[serde(default)]
    ligature_lookups: Vec<LigatureLookupPlan>,
    #[serde(default)]
    features: Vec<FeaturePlan>,
    #[serde(default)]
    new_glyphs: Vec<NewGlyphPlan>,
    #[serde(default)]
    palettes: Vec<Vec<PaletteColor>>,
    #[serde(default)]
    palette_types: Vec<u32>,
    #[serde(default)]
    colr: Vec<ColrPlan>,
    /// Reverse chaining contextual single substitutions (GSUB type 8).
    #[serde(default)]
    reverse_rules: Vec<ReverseRulePlan>,
    #[serde(default)]
    gpos: Option<GposPlan>,
}

#[derive(Deserialize, Default)]
struct GposPlan {
    #[serde(default)]
    adjustments: Vec<GposAdjustment>,
}

#[derive(Deserialize)]
struct GposAdjustment {
    glyph: u16,
    #[serde(default)]
    x: i16,
    #[serde(default)]
    y: i16,
    #[serde(default)]
    advance: i16,
}

#[derive(Deserialize, Clone)]
struct FeaturePlan {
    tag: String,
    #[serde(default)]
    lookups: Vec<(u8, u16)>,
}

#[derive(Deserialize)]
struct LigatureLookupPlan {
    #[serde(default)]
    rules: Vec<LigatureRulePlan>,
}

#[derive(Deserialize)]
struct LigatureRulePlan {
    input: Vec<u16>,
    to: u16,
}

#[derive(Deserialize)]
struct ReverseRulePlan {
    /// Coverage of the glyph being substituted.
    input: Vec<u16>,
    /// Glyphs that follow the input in logical order, nearest first.
    #[serde(default)]
    backtrack: Vec<Vec<u16>>,
    /// Glyphs that precede the input in logical order, nearest first.
    #[serde(default)]
    lookahead: Vec<Vec<u16>>,
    /// (from glyph id, to glyph id)
    map: Vec<(u16, u16)>,
    /// Extra subtables in the same lookup, tried in order. Each glyph is
    /// substituted at most once per lookup, so ordered subtables can classify
    /// a glyph exactly once based on its already processed right neighbour.
    #[serde(default)]
    more: Vec<ReverseSubtablePlan>,
}

#[derive(Deserialize)]
struct ReverseSubtablePlan {
    input: Vec<u16>,
    #[serde(default)]
    backtrack: Vec<Vec<u16>>,
    #[serde(default)]
    lookahead: Vec<Vec<u16>>,
    map: Vec<(u16, u16)>,
}

#[derive(Deserialize)]
struct SingleLookupPlan {
    /// (from glyph id, to glyph id)
    map: Vec<(u16, u16)>,
}

#[derive(Deserialize)]
struct ChainRulePlan {
    /// Coverage glyph list per input position.
    input: Vec<Vec<u16>>,
    #[serde(default)]
    backtrack: Vec<Vec<u16>>,
    #[serde(default)]
    lookahead: Vec<Vec<u16>>,
    substitutions: Vec<SubstitutionPlan>,
    /// Extra chained-context subtables in the same lookup, tried in order at
    /// each position. Lets a closing rule win over a propagation rule while
    /// both see glyphs already substituted to their left.
    #[serde(default)]
    more: Vec<ChainSubtablePlan>,
}

#[derive(Deserialize)]
struct ChainSubtablePlan {
    input: Vec<Vec<u16>>,
    #[serde(default)]
    backtrack: Vec<Vec<u16>>,
    #[serde(default)]
    lookahead: Vec<Vec<u16>>,
    substitutions: Vec<SubstitutionPlan>,
}

#[derive(Deserialize)]
struct SubstitutionPlan {
    index: u16,
    single_lookup: u16,
}

#[derive(Deserialize)]
struct InstancePlan {
    glyph: u16,
    weight: f32,
}

#[derive(Deserialize)]
struct NewGlyphPlan {
    name: String,
    advance: u16,
    /// Base glyph whose variation data this glyph should inherit.
    #[serde(default)]
    origin: Option<u16>,
    /// Build this glyph from a variable font instance at the given weight.
    #[serde(default)]
    instance: Option<InstancePlan>,
    /// Base glyph to draw, optionally through `transform`.
    #[serde(default)]
    source: Option<u16>,
    /// Affine matrix [a, b, c, d, e, f] applied after instancing.
    #[serde(default)]
    transform: Option<[f64; 6]>,
    #[serde(default)]
    lsb: i16,
    /// Closed polygons (list of points). Empty means an empty glyph.
    #[serde(default)]
    contours: Vec<Vec<[f64; 2]>>,
    /// Composite glyph components; used when contours is empty.
    #[serde(default)]
    components: Vec<ComponentPlan>,
}

#[derive(Deserialize)]
struct ComponentPlan {
    glyph: u16,
    #[serde(default)]
    x: f64,
    #[serde(default)]
    y: f64,
}

#[derive(Serialize, Deserialize)]
struct PaletteColor {
    r: u8,
    g: u8,
    b: u8,
    #[serde(default = "default_alpha")]
    a: u8,
}

fn default_alpha() -> u8 {
    255
}

#[derive(Deserialize)]
struct ColrPlan {
    glyph: u16,
    /// (layer glyph id, palette index). 0xFFFF = text foreground.
    layers: Vec<(u16, u16)>,
}

fn coverage(gids: &[u16]) -> Result<CoverageTable, String> {
    if gids.is_empty() {
        return Err("empty coverage table".into());
    }
    let mut sorted = gids.to_vec();
    sorted.sort_unstable();
    sorted.dedup();
    Ok(CoverageTable::format_1(
        sorted.into_iter().map(GlyphId16::new).collect(),
    ))
}

fn build_simple_glyph(contours: &[Vec<[f64; 2]>]) -> Result<Glyph, String> {
    let mut path = BezPath::new();
    for contour in contours {
        if contour.len() < 3 {
            return Err("contour needs at least 3 points".into());
        }
        path.move_to((contour[0][0], contour[0][1]));
        for p in &contour[1..] {
            path.line_to((p[0], p[1]));
        }
        path.close_path();
    }
    let simple = SimpleGlyph::from_bezpath(&path)
        .map_err(|e| format!("failed to build simple glyph: {e:?}"))?;
    Ok(Glyph::Simple(simple))
}

struct PathPen {
    path: BezPath,
}

impl skrifa::outline::OutlinePen for PathPen {
    fn move_to(&mut self, x: f32, y: f32) {
        self.path.move_to((x as f64, y as f64));
    }

    fn line_to(&mut self, x: f32, y: f32) {
        self.path.line_to((x as f64, y as f64));
    }

    fn quad_to(&mut self, cx0: f32, cy0: f32, x: f32, y: f32) {
        self.path
            .quad_to((cx0 as f64, cy0 as f64), (x as f64, y as f64));
    }

    fn curve_to(&mut self, cx0: f32, cy0: f32, cx1: f32, cy1: f32, x: f32, y: f32) {
        self.path.curve_to(
            (cx0 as f64, cy0 as f64),
            (cx1 as f64, cy1 as f64),
            (x as f64, y as f64),
        );
    }

    fn close(&mut self) {
        self.path.close_path();
    }
}

fn build_instance_glyph(
    font_bytes: &[u8],
    glyph_id: u16,
    weight: Option<f32>,
    transform: Option<[f64; 6]>,
) -> Result<Glyph, String> {
    use skrifa::prelude::{MetadataProvider, Size};
    let font = skrifa::FontRef::new(font_bytes).map_err(|e| format!("instance font: {e:?}"))?;
    let location = weight.map(|weight| font.axes().location([("wght", weight)]));
    let glyph = font
        .outline_glyphs()
        .get(skrifa::GlyphId::new(glyph_id as u32))
        .ok_or_else(|| format!("instance glyph {glyph_id} not found"))?;
    let mut pen = PathPen {
        path: BezPath::new(),
    };
    let settings = match &location {
        Some(location) => skrifa::outline::DrawSettings::unhinted(Size::unscaled(), location),
        None => skrifa::outline::DrawSettings::unhinted(
            Size::unscaled(),
            skrifa::instance::LocationRef::default(),
        ),
    };
    glyph
        .draw(settings, &mut pen)
        .map_err(|e| format!("instance glyph {glyph_id}: {e:?}"))?;
    if pen.path.elements().is_empty() {
        return Ok(Glyph::Empty);
    }
    if let Some(m) = transform {
        pen.path.apply_affine(Affine::new(m));
    }
    let simple = SimpleGlyph::from_bezpath(&pen.path)
        .map_err(|e| format!("instance glyph {glyph_id} path: {e:?}"))?;
    Ok(Glyph::Simple(simple))
}

fn build_cpal(palettes: &[Vec<PaletteColor>], types: &[u32]) -> Result<Vec<u8>, String> {
    if palettes.is_empty() {
        return Err("CPAL requires at least one palette".into());
    }
    let entry_count = palettes[0].len();
    if entry_count == 0 {
        return Err("CPAL palette has no entries".into());
    }
    for palette in palettes {
        if palette.len() != entry_count {
            return Err("all CPAL palettes must have the same number of entries".into());
        }
    }
    let num_palettes = u16::try_from(palettes.len()).map_err(|_| "too many CPAL palettes")?;
    let num_entries = u16::try_from(entry_count).map_err(|_| "too many CPAL entries")?;
    let num_records =
        u16::try_from(entry_count * palettes.len()).map_err(|_| "too many CPAL color records")?;
    let palette_types: Vec<u32> = if types.is_empty() {
        vec![3u32; palettes.len()]
    } else {
        if types.len() != palettes.len() {
            return Err("palette_types length must match palette count".into());
        }
        types.to_vec()
    };
    let header_len = 24 + 2 * palettes.len();
    let color_offset = (header_len + 3) & !3;
    let types_offset = color_offset + 4 * num_records as usize;
    let total = types_offset + 4 * palettes.len();
    let mut out = Vec::with_capacity(total);
    out.extend_from_slice(&1u16.to_be_bytes()); // version 1
    out.extend_from_slice(&num_entries.to_be_bytes());
    out.extend_from_slice(&num_palettes.to_be_bytes());
    out.extend_from_slice(&num_records.to_be_bytes());
    out.extend_from_slice(&(color_offset as u32).to_be_bytes());
    for i in 0..palettes.len() {
        let index = (i * entry_count) as u16;
        out.extend_from_slice(&index.to_be_bytes());
    }
    out.extend_from_slice(&(types_offset as u32).to_be_bytes());
    out.extend_from_slice(&0u32.to_be_bytes()); // paletteLabelsArray
    out.extend_from_slice(&0u32.to_be_bytes()); // paletteEntryLabelsArray
    while out.len() < color_offset {
        out.push(0);
    }
    for palette in palettes {
        for c in palette {
            out.push(c.b);
            out.push(c.g);
            out.push(c.r);
            out.push(c.a);
        }
    }
    for t in &palette_types {
        out.extend_from_slice(&t.to_be_bytes());
    }
    Ok(out)
}

fn build_composite_glyph(
    components: &[ComponentPlan],
    glyf: &read_fonts::tables::glyf::Glyf<'_>,
    loca: &read_fonts::tables::loca::Loca<'_>,
    old_count: usize,
) -> Result<Glyph, String> {
    let mut composite: Option<CompositeGlyph> = None;
    for c in components {
        let gid16 = u16::try_from(c.glyph)
            .map_err(|_| format!("component glyph {} out of range", c.glyph))?;
        if (gid16 as usize) >= old_count {
            return Err(format!(
                "composite component glyph {gid16} is not a base glyph"
            ));
        }
        let x = c.x.round();
        let y = c.y.round();
        if x < i16::MIN as f64 || x > i16::MAX as f64 || y < i16::MIN as f64 || y > i16::MAX as f64
        {
            return Err("composite component offset out of i16 range".into());
        }
        let ox = x as i16;
        let oy = y as i16;
        let Some(entry) = loca.get(read_fonts::types::GlyphId::new(gid16 as u32), glyf) else {
            return Err(format!("cannot read component glyph {gid16}"));
        };
        let Some(g) = entry.glyph() else {
            continue;
        };
        let bbox = Bbox {
            x_min: g.x_min().saturating_add(ox),
            y_min: g.y_min().saturating_add(oy),
            x_max: g.x_max().saturating_add(ox),
            y_max: g.y_max().saturating_add(oy),
        };
        let component = Component::new(
            GlyphId16::new(gid16).into(),
            Anchor::Offset { x: ox, y: oy },
            Transform::default(),
            ComponentFlags::default(),
        );
        match composite.as_mut() {
            Some(existing) => existing.add_component(component, bbox),
            None => composite = Some(CompositeGlyph::new(component, bbox)),
        }
    }
    match composite {
        Some(glyph) => Ok(Glyph::Composite(glyph)),
        None => Ok(Glyph::Empty),
    }
}

#[derive(Clone, PartialEq)]
struct PhantomTuple {
    peak: Vec<F2Dot14>,
    start: Option<Vec<F2Dot14>>,
    end: Option<Vec<F2Dot14>>,
    /// Deltas for the four phantom points: lsb, advance/rsb, top, bottom.
    phantom: [(i32, i32); 4],
}

fn tents_from_parts(
    peak: &[F2Dot14],
    start: Option<&[F2Dot14]>,
    end: Option<&[F2Dot14]>,
) -> Vec<Tent> {
    (0..peak.len())
        .map(|i| {
            let intermediate = match (start, end) {
                (Some(s), Some(e)) if i < s.len() && i < e.len() => Some((s[i], e[i])),
                _ => None,
            };
            Tent::new(peak[i], intermediate)
        })
        .collect()
}

fn tuple_tents_and_parts(
    tuple: &read_fonts::tables::variations::TupleVariation<
        '_,
        read_fonts::tables::gvar::GlyphDelta,
    >,
    axis_count: usize,
) -> (
    Vec<Tent>,
    Vec<F2Dot14>,
    Option<Vec<F2Dot14>>,
    Option<Vec<F2Dot14>>,
) {
    let peak_tuple = tuple.peak();
    let mut peak = Vec::with_capacity(axis_count);
    for i in 0..axis_count {
        peak.push(peak_tuple.get(i).unwrap_or_default());
    }
    let (start, end) = match (tuple.intermediate_start(), tuple.intermediate_end()) {
        (Some(s), Some(e)) => {
            let mut start = Vec::with_capacity(axis_count);
            let mut end = Vec::with_capacity(axis_count);
            for i in 0..axis_count {
                start.push(s.get(i).unwrap_or_default());
                end.push(e.get(i).unwrap_or_default());
            }
            (Some(start), Some(end))
        }
        _ => (None, None),
    };
    let tents = tents_from_parts(&peak, start.as_deref(), end.as_deref());
    (tents, peak, start, end)
}

fn old_glyph_variations(
    gvar: &read_fonts::tables::gvar::SelectedGvar<'_>,
    point_counts: &[usize],
    axis_count: usize,
) -> Result<Vec<GlyphVariations>, String> {
    let mut result = Vec::with_capacity(point_counts.len());
    for (gid, point_count) in point_counts.iter().enumerate() {
        let total = *point_count + 4;
        let data = gvar
            .glyph_variation_data(read_fonts::types::GlyphId::new(gid as u32))
            .map_err(|e| format!("gvar glyph {gid}: {e}"))?;
        let mut variations: Vec<GlyphDeltas> = Vec::new();
        if let Some(data) = data {
            for tuple in data.tuples() {
                let (tents, _, _, _) = tuple_tents_and_parts(&tuple, axis_count);
                let mut deltas = vec![GlyphDelta::optional(0, 0); total];
                let referenced: Vec<usize> = if tuple.has_deltas_for_all_points() {
                    (0..total).collect()
                } else {
                    tuple
                        .point_numbers()
                        .map(|p| p as usize)
                        .filter(|p| *p < total)
                        .collect()
                };
                for d in tuple.deltas() {
                    let pos = d.position as usize;
                    if pos < total {
                        let x = d.x_delta.clamp(i16::MIN as i32, i16::MAX as i32) as i16;
                        let y = d.y_delta.clamp(i16::MIN as i32, i16::MAX as i32) as i16;
                        deltas[pos] = GlyphDelta::required(x, y);
                    }
                }
                for pos in referenced {
                    let d = deltas[pos];
                    deltas[pos] = GlyphDelta::new(d.x, d.y, true);
                }
                variations.push(GlyphDeltas::new(tents, deltas));
            }
        }
        result.push(GlyphVariations::new(
            write_fonts::types::GlyphId::new(gid as u32),
            variations,
        ));
    }
    Ok(result)
}

fn phantom_tuples(
    gvar: &read_fonts::tables::gvar::SelectedGvar<'_>,
    point_counts: &[usize],
    gid: u16,
    axis_count: usize,
) -> Result<Vec<PhantomTuple>, String> {
    let point_count = point_counts.get(gid as usize).copied().unwrap_or(0);
    let Some(data) = gvar
        .glyph_variation_data(read_fonts::types::GlyphId::new(gid as u32))
        .map_err(|e| format!("gvar glyph {gid}: {e}"))?
    else {
        return Ok(Vec::new());
    };
    let mut out = Vec::new();
    for tuple in data.tuples() {
        let (_, peak, start, end) = tuple_tents_and_parts(&tuple, axis_count);
        let mut phantom = [(0i32, 0i32); 4];
        for d in tuple.deltas() {
            let pos = d.position as usize;
            if pos >= point_count && pos < point_count + 4 {
                phantom[pos - point_count] = (d.x_delta, d.y_delta);
            }
        }
        if phantom.iter().all(|(x, y)| *x == 0 && *y == 0) {
            continue;
        }
        out.push(PhantomTuple {
            peak,
            start,
            end,
            phantom,
        });
    }
    Ok(out)
}

fn merge_phantom_tuples(sources: Vec<Vec<PhantomTuple>>) -> Vec<PhantomTuple> {
    let mut out: Vec<PhantomTuple> = Vec::new();
    for source in sources {
        for tuple in source {
            if let Some(existing) = out
                .iter_mut()
                .find(|e| e.peak == tuple.peak && e.start == tuple.start && e.end == tuple.end)
            {
                for i in 0..4 {
                    existing.phantom[i].0 += tuple.phantom[i].0;
                    existing.phantom[i].1 += tuple.phantom[i].1;
                }
            } else {
                out.push(tuple);
            }
        }
    }
    out
}

fn new_glyph_variations(tuples: &[PhantomTuple], point_count: usize) -> Vec<GlyphDeltas> {
    let mut out = Vec::new();
    for tuple in tuples {
        if tuple.phantom.iter().all(|(x, y)| *x == 0 && *y == 0) {
            continue;
        }
        let total = point_count + 4;
        let mut deltas = vec![GlyphDelta::optional(0, 0); total];
        for (i, (dx, dy)) in tuple.phantom.iter().enumerate() {
            if *dx != 0 || *dy != 0 {
                let x = (*dx).clamp(i16::MIN as i32, i16::MAX as i32) as i16;
                let y = (*dy).clamp(i16::MIN as i32, i16::MAX as i32) as i16;
                deltas[point_count + i] = GlyphDelta::required(x, y);
            }
        }
        let tents = tents_from_parts(&tuple.peak, tuple.start.as_deref(), tuple.end.as_deref());
        out.push(GlyphDeltas::new(tents, deltas));
    }
    out
}

fn write_glyph_point_count(glyph: &Glyph) -> usize {
    match glyph {
        Glyph::Empty => 0,
        Glyph::Simple(simple) => simple.contours.iter().map(|c| c.len()).sum(),
        Glyph::Composite(composite) => composite.components().len(),
    }
}

fn compile_inner(json: &str, font_bytes: &[u8]) -> Result<Vec<u8>, String> {
    let plan: CompilePlan =
        serde_json::from_str(json).map_err(|e| format!("invalid compile plan: {e}"))?;
    let font = FontRef::new(font_bytes).map_err(|e| format!("invalid font: {e}"))?;
    if font.glyf().is_err() {
        return Err("only TrueType (glyf) fonts are supported in this MVP".into());
    }
    let old_count = font
        .maxp()
        .map_err(|e| format!("missing maxp: {e}"))?
        .num_glyphs() as usize;
    let new_count = old_count + plan.new_glyphs.len();
    if new_count > u16::MAX as usize {
        return Err("glyph count overflow (> 65535)".into());
    }

    // --- glyf / loca ---
    let glyf = font.glyf().map_err(|e| format!("missing glyf: {e}"))?;
    let loca = font.loca(None).map_err(|e| format!("missing loca: {e}"))?;
    let mut glyf_builder = GlyfLocaBuilder::new();
    let mut old_point_counts: Vec<usize> = Vec::with_capacity(old_count);
    for gid in 0..old_count {
        match loca.get(read_fonts::types::GlyphId::new(gid as u32), &glyf) {
            Some(LocaGlyph::Empty) => {
                old_point_counts.push(0);
                glyf_builder
                    .add_glyph(&Glyph::Empty)
                    .map_err(|e| format!("glyph {gid}: {e}"))?;
            }
            Some(LocaGlyph::Glyph(g)) => {
                let count = match &g {
                    read_fonts::tables::glyf::Glyph::Simple(simple) => simple.num_points(),
                    read_fonts::tables::glyf::Glyph::Composite(composite) => {
                        composite.components().count()
                    }
                };
                old_point_counts.push(count);
                let owned = Glyph::from_table_ref(&g);
                glyf_builder
                    .add_glyph(&owned)
                    .map_err(|e| format!("glyph {gid}: {e}"))?;
            }
            None => return Err(format!("cannot read glyph {gid}")),
        };
    }
    let mut max_new_components = 0u16;
    let mut new_glyph_values: Vec<Glyph> = Vec::with_capacity(plan.new_glyphs.len());
    for ng in &plan.new_glyphs {
        let glyph = if ng.instance.is_some() || ng.source.is_some() {
            let source = ng
                .instance
                .as_ref()
                .map(|instance| instance.glyph)
                .or(ng.source)
                .ok_or_else(|| format!("new glyph '{}': missing source", ng.name))?;
            let weight = ng.instance.as_ref().map(|instance| instance.weight);
            build_instance_glyph(font_bytes, source, weight, ng.transform)?
        } else if !ng.components.is_empty() {
            max_new_components = max_new_components.max(ng.components.len() as u16);
            build_composite_glyph(&ng.components, &glyf, &loca, old_count)?
        } else if ng.contours.is_empty() {
            Glyph::Empty
        } else {
            build_simple_glyph(&ng.contours)?
        };
        glyf_builder
            .add_glyph(&glyph)
            .map_err(|e| format!("new glyph '{}': {e}", ng.name))?;
        new_glyph_values.push(glyph);
    }
    let (new_glyf, new_loca, loca_format) = glyf_builder.build();

    // --- gvar (variable fonts) ---
    let mut new_gvar: Option<WriteGvar> = None;
    let has_gvar = font.data_for_tag(Tag::new(b"gvar")).is_some()
        || font.data_for_tag(Tag::new(b"GVAR")).is_some();
    if has_gvar {
        let gvar = font.selected_gvar().map_err(|e| format!("gvar: {e}"))?;
        let axis_count = gvar.axis_count() as usize;
        let mut variations = old_glyph_variations(&gvar, &old_point_counts, axis_count)?;
        let new_point_counts: Vec<usize> = new_glyph_values
            .iter()
            .map(write_glyph_point_count)
            .collect();
        for (i, ng) in plan.new_glyphs.iter().enumerate() {
            let gid = old_count + i;
            let tuples = if !ng.components.is_empty() {
                let mut sources = Vec::new();
                for component in &ng.components {
                    if (component.glyph as usize) < old_point_counts.len() {
                        sources.push(phantom_tuples(
                            &gvar,
                            &old_point_counts,
                            component.glyph,
                            axis_count,
                        )?);
                    }
                }
                merge_phantom_tuples(sources)
            } else if let Some(origin) = ng.origin {
                if (origin as usize) < old_point_counts.len() {
                    phantom_tuples(&gvar, &old_point_counts, origin, axis_count)?
                } else {
                    Vec::new()
                }
            } else {
                Vec::new()
            };
            let vars = new_glyph_variations(&tuples, new_point_counts[i]);
            variations.push(GlyphVariations::new(
                write_fonts::types::GlyphId::new(gid as u32),
                vars,
            ));
        }
        new_gvar = Some(
            WriteGvar::new(variations, axis_count as u16)
                .map_err(|e| format!("gvar build: {e:?}"))?,
        );
    }

    // --- hmtx / hhea / head / maxp ---
    let old_hmtx = font.hmtx().map_err(|e| format!("missing hmtx: {e}"))?;
    let mut h_metrics = Vec::with_capacity(new_count);
    for gid in 0..old_count {
        let g = read_fonts::types::GlyphId::new(gid as u32);
        h_metrics.push(LongMetric::new(
            old_hmtx.advance(g).unwrap_or(0),
            old_hmtx.side_bearing(g).unwrap_or(0),
        ));
    }
    for (ng, glyph) in plan.new_glyphs.iter().zip(new_glyph_values.iter()) {
        let lsb = glyph.bbox().map(|bbox| bbox.x_min).unwrap_or(ng.lsb);
        h_metrics.push(LongMetric::new(ng.advance, lsb));
    }
    let new_hmtx = Hmtx::new(h_metrics, Vec::new());

    let mut new_hhea: Hhea = font
        .hhea()
        .map_err(|e| format!("missing hhea: {e}"))?
        .to_owned_table();
    new_hhea.number_of_h_metrics = new_count as u16;

    let mut new_maxp: Maxp = font
        .maxp()
        .map_err(|e| format!("missing maxp: {e}"))?
        .to_owned_table();
    new_maxp.num_glyphs = new_count as u16;
    if max_new_components > new_maxp.max_component_elements.unwrap_or(0) {
        new_maxp.max_component_elements = Some(max_new_components);
    }

    let mut new_head: Head = font
        .head()
        .map_err(|e| format!("missing head: {e}"))?
        .to_owned_table();
    new_head.index_to_loc_format = loca_format as i16;

    // --- post (preserve glyph names, append new ones when possible) ---
    let new_post = build_post(&font, old_count, &plan.new_glyphs)?;

    // --- COLR / CPAL ---
    let has_colr = !plan.colr.is_empty();
    let mut new_colr: Option<Colr> = None;
    let mut new_cpal: Option<Vec<u8>> = None;
    if has_colr {
        let mut base_records = Vec::with_capacity(plan.colr.len());
        let mut layer_records: Vec<Layer> = Vec::new();
        for entry in &plan.colr {
            if entry.layers.is_empty() {
                continue;
            }
            let first = layer_records.len() as u16;
            for (glyph, palette_index) in &entry.layers {
                layer_records.push(Layer::new(GlyphId16::new(*glyph), *palette_index));
            }
            base_records.push(BaseGlyph::new(
                GlyphId16::new(entry.glyph),
                first,
                entry.layers.len() as u16,
            ));
        }
        base_records.sort_by_key(|b| b.glyph_id);
        let num_layers = layer_records.len() as u16;
        let colr = Colr::new(
            base_records.len() as u16,
            Some(base_records),
            Some(layer_records),
            num_layers,
        );
        new_colr = Some(colr);
        new_cpal = Some(build_cpal(&plan.palettes, &plan.palette_types)?);
    }

    // --- GSUB ---
    let has_gsub = !plan.single_lookups.is_empty()
        || !plan.chain_rules.is_empty()
        || !plan.reverse_rules.is_empty()
        || plan
            .ligature_lookups
            .iter()
            .any(|lookup| !lookup.rules.is_empty());
    let mut new_gsub: Option<Gsub> = None;
    if has_gsub {
        let single_count = plan.single_lookups.len();
        let mut lookups: Vec<SubstitutionLookup> = Vec::new();
        for single in &plan.single_lookups {
            if single.map.is_empty() {
                return Err("empty single substitution lookup".into());
            }
            let mut pairs = single.map.clone();
            pairs.sort_by_key(|p| p.0);
            let from: Vec<GlyphId16> = pairs.iter().map(|p| GlyphId16::new(p.0)).collect();
            let to: Vec<GlyphId16> = pairs.iter().map(|p| GlyphId16::new(p.1)).collect();
            let subst =
                write_fonts::tables::gsub::SingleSubst::format_2(CoverageTable::format_1(from), to);
            let lookup = Lookup::new(LookupFlag::empty(), vec![subst]);
            lookups.push(lookup.into());
        }
        let mut chain_indices: Vec<u16> = Vec::new();
        for rule in &plan.chain_rules {
            if rule.input.is_empty() {
                return Err("chain rule with empty input".into());
            }
            let input: Vec<CoverageTable> = rule
                .input
                .iter()
                .map(|g| coverage(g))
                .collect::<Result<_, _>>()?;
            let backtrack: Vec<CoverageTable> = rule
                .backtrack
                .iter()
                .map(|g| coverage(g))
                .collect::<Result<_, _>>()?;
            let lookahead: Vec<CoverageTable> = rule
                .lookahead
                .iter()
                .map(|g| coverage(g))
                .collect::<Result<_, _>>()?;
            let records: Vec<SequenceLookupRecord> = rule
                .substitutions
                .iter()
                .map(|s| {
                    if s.single_lookup as usize >= single_count {
                        Err("substitution references unknown single lookup".to_string())
                    } else if s.index as usize >= rule.input.len() {
                        Err("substitution index out of input range".to_string())
                    } else {
                        Ok(SequenceLookupRecord::new(s.index, s.single_lookup))
                    }
                })
                .collect::<Result<_, _>>()?;
            let subtable = ChainedSequenceContextFormat3::new(backtrack, input, lookahead, records);
            let mut concretes = vec![SubstitutionChainContext::from(
                ChainedSequenceContext::Format3(subtable),
            )];
            for extra in &rule.more {
                if extra.input.is_empty() {
                    return Err("chain subtable with empty input".into());
                }
                let input: Vec<CoverageTable> = extra
                    .input
                    .iter()
                    .map(|g| coverage(g))
                    .collect::<Result<_, _>>()?;
                let backtrack: Vec<CoverageTable> = extra
                    .backtrack
                    .iter()
                    .map(|g| coverage(g))
                    .collect::<Result<_, _>>()?;
                let lookahead: Vec<CoverageTable> = extra
                    .lookahead
                    .iter()
                    .map(|g| coverage(g))
                    .collect::<Result<_, _>>()?;
                let records: Vec<SequenceLookupRecord> = extra
                    .substitutions
                    .iter()
                    .map(|s| {
                        if s.single_lookup as usize >= single_count {
                            return Err("substitution references unknown single lookup".to_string());
                        }
                        if s.index as usize >= extra.input.len() {
                            return Err("substitution index out of input range".to_string());
                        }
                        Ok(SequenceLookupRecord::new(s.index, s.single_lookup))
                    })
                    .collect::<Result<_, _>>()?;
                let subtable =
                    ChainedSequenceContextFormat3::new(backtrack, input, lookahead, records);
                concretes.push(SubstitutionChainContext::from(
                    ChainedSequenceContext::Format3(subtable),
                ));
            }
            let lookup = Lookup::new(LookupFlag::empty(), concretes);
            let idx = lookups.len() as u16;
            chain_indices.push(idx);
            lookups.push(lookup.into());
        }
        let chain_base = single_count;
        let reverse_base = lookups.len();
        for rule in &plan.reverse_rules {
            if rule.input.is_empty() || rule.map.is_empty() {
                return Err("reverse rule with empty input or map".into());
            }
            let mut pairs = rule.map.clone();
            pairs.sort_by_key(|p| p.0);
            pairs.dedup_by_key(|p| p.0);
            let mut input = rule.input.clone();
            input.sort_unstable();
            input.dedup();
            let mut subst = Vec::with_capacity(input.len());
            for gid in &input {
                let to = pairs
                    .iter()
                    .find(|p| p.0 == *gid)
                    .map(|p| p.1)
                    .ok_or_else(|| format!("reverse rule has no substitute for glyph {gid}"))?;
                subst.push(GlyphId16::new(to));
            }
            let backtrack: Vec<CoverageTable> = rule
                .backtrack
                .iter()
                .map(|g| coverage(g))
                .collect::<Result<_, _>>()?;
            let lookahead: Vec<CoverageTable> = rule
                .lookahead
                .iter()
                .map(|g| coverage(g))
                .collect::<Result<_, _>>()?;
            let mut subtables = vec![ReverseChainSingleSubstFormat1::new(
                coverage(&input)?,
                backtrack,
                lookahead,
                subst,
            )];
            for extra in &rule.more {
                if extra.input.is_empty() || extra.map.is_empty() {
                    return Err("reverse subtable with empty input or map".into());
                }
                let mut input = extra.input.clone();
                input.sort_unstable();
                input.dedup();
                let mut subst = Vec::with_capacity(input.len());
                for gid in &input {
                    let to = extra
                        .map
                        .iter()
                        .find(|p| p.0 == *gid)
                        .map(|p| p.1)
                        .ok_or_else(|| format!("reverse rule has no substitute for glyph {gid}"))?;
                    subst.push(GlyphId16::new(to));
                }
                let backtrack: Vec<CoverageTable> = extra
                    .backtrack
                    .iter()
                    .map(|g| coverage(g))
                    .collect::<Result<_, _>>()?;
                let lookahead: Vec<CoverageTable> = extra
                    .lookahead
                    .iter()
                    .map(|g| coverage(g))
                    .collect::<Result<_, _>>()?;
                subtables.push(ReverseChainSingleSubstFormat1::new(
                    coverage(&input)?,
                    backtrack,
                    lookahead,
                    subst,
                ));
            }
            let lookup = Lookup::new(LookupFlag::empty(), subtables);
            lookups.push(lookup.into());
        }
        let ligature_base = lookups.len();
        for ligature_lookup in &plan.ligature_lookups {
            if ligature_lookup.rules.is_empty() {
                return Err("empty ligature lookup".into());
            }
            let mut builder = LigatureSubBuilder::default();
            for rule in &ligature_lookup.rules {
                if rule.input.len() < 2 {
                    return Err("ligature rule needs at least 2 input glyphs".into());
                }
                builder.insert(
                    rule.input.iter().map(|g| GlyphId16::new(*g)).collect(),
                    GlyphId16::new(rule.to),
                );
            }
            let mut var_store = VariationStoreBuilder::new(0);
            let subtables: Vec<write_fonts::tables::gsub::LigatureSubst> = builder
                .build(&mut var_store)
                .into_iter()
                .map(Into::into)
                .collect();
            let lookup = Lookup::new(LookupFlag::empty(), subtables);
            lookups.push(lookup.into());
        }
        let feature_source: Vec<FeaturePlan> = if plan.features.is_empty() {
            let mut entries: Vec<(u8, u16)> = Vec::new();
            for i in 0..plan.chain_rules.len() {
                entries.push((0, i as u16));
            }
            for i in 0..plan.reverse_rules.len() {
                entries.push((2, i as u16));
            }
            for i in 0..plan.ligature_lookups.len() {
                entries.push((3, i as u16));
            }
            if entries.is_empty() {
                Vec::new()
            } else {
                vec![FeaturePlan {
                    tag: "calt".to_string(),
                    lookups: entries,
                }]
            }
        } else {
            plan.features.clone()
        };
        let mut feature_records: Vec<(String, Vec<u16>)> = Vec::new();
        for feature in &feature_source {
            if feature.lookups.is_empty() {
                continue;
            }
            if feature.tag.len() != 4 {
                return Err(format!(
                    "feature tag '{}' must be 4 characters",
                    feature.tag
                ));
            }
            let mut indices: Vec<u16> = Vec::new();
            for (kind, index) in &feature.lookups {
                let idx = match kind {
                    0 => {
                        if (*index as usize) >= plan.chain_rules.len() {
                            return Err("feature lookup references unknown chain rule".into());
                        }
                        chain_base + *index as usize
                    }
                    1 => {
                        if (*index as usize) >= single_count {
                            return Err("feature lookup references unknown single lookup".into());
                        }
                        *index as usize
                    }
                    2 => {
                        if (*index as usize) >= plan.reverse_rules.len() {
                            return Err("feature lookup references unknown reverse rule".into());
                        }
                        reverse_base + *index as usize
                    }
                    3 => {
                        if (*index as usize) >= plan.ligature_lookups.len() {
                            return Err("feature lookup references unknown ligature lookup".into());
                        }
                        ligature_base + *index as usize
                    }
                    _ => return Err(format!("unknown feature lookup kind {kind}")),
                };
                if idx >= lookups.len() {
                    return Err(format!(
                        "feature {} lookup index {} out of range",
                        feature.tag, idx
                    ));
                }
                indices.push(idx as u16);
            }
            if !indices.is_empty() {
                feature_records.push((feature.tag.clone(), indices));
            }
        }
        feature_records.sort_by(|a, b| a.0.cmp(&b.0));
        let mut records: Vec<FeatureRecord> = Vec::with_capacity(feature_records.len());
        for (tag, indices) in feature_records {
            let bytes: [u8; 4] = tag
                .as_bytes()
                .try_into()
                .map_err(|_| format!("feature tag '{tag}' must be 4 ASCII bytes"))?;
            records.push(FeatureRecord::new(
                Tag::new(&bytes),
                Feature::new(None, indices),
            ));
        }
        if records.is_empty() {
            return Err("GSUB has lookups but no features".into());
        }
        let feature_indices: Vec<u16> = (0..records.len() as u16).collect();
        let lookup_list = LookupList::new(lookups);
        let features = FeatureList::new(records);
        let lang_sys = LangSys::new(feature_indices);
        let script = Script::new(Some(lang_sys), vec![]);
        let scripts = ScriptList::new(vec![
            ScriptRecord::new(Tag::new(b"DFLT"), script.clone()),
            ScriptRecord::new(Tag::new(b"latn"), script),
        ]);
        new_gsub = Some(Gsub::new(scripts, features, lookup_list));
    }

    // --- GPOS ---
    let new_gpos = match &plan.gpos {
        Some(gpos) => build_gpos(&font, gpos)?,
        None => None,
    };

    // --- assemble font ---
    let mut builder = FontBuilder::new();
    builder
        .add_table(&new_head)
        .map_err(|e| format!("head: {e}"))?;
    builder
        .add_table(&new_hhea)
        .map_err(|e| format!("hhea: {e}"))?;
    builder
        .add_table(&new_maxp)
        .map_err(|e| format!("maxp: {e}"))?;
    builder
        .add_table(&new_hmtx)
        .map_err(|e| format!("hmtx: {e}"))?;
    builder
        .add_table(&new_glyf)
        .map_err(|e| format!("glyf: {e}"))?;
    builder
        .add_table(&new_loca)
        .map_err(|e| format!("loca: {e}"))?;
    builder
        .add_table(&new_post)
        .map_err(|e| format!("post: {e}"))?;
    if let Some(ref gvar) = new_gvar {
        builder.add_table(gvar).map_err(|e| format!("gvar: {e}"))?;
    }
    if let Some(ref colr) = new_colr {
        builder.add_table(colr).map_err(|e| format!("COLR: {e}"))?;
    }
    if let Some(cpal) = new_cpal {
        builder.add_raw(Tag::new(b"CPAL"), cpal);
    }
    if let Some(ref gsub) = new_gsub {
        builder.add_table(gsub).map_err(|e| format!("GSUB: {e}"))?;
    }
    if let Some(ref gpos) = new_gpos {
        builder.add_table(gpos).map_err(|e| format!("GPOS: {e}"))?;
    }

    let mut skip: Vec<Tag> = vec![
        Tag::new(b"head"),
        Tag::new(b"hhea"),
        Tag::new(b"maxp"),
        Tag::new(b"hmtx"),
        Tag::new(b"glyf"),
        Tag::new(b"loca"),
        Tag::new(b"post"),
        Tag::new(b"DSIG"),
        Tag::new(b"COLR"),
        Tag::new(b"CPAL"),
        Tag::new(b"GSUB"),
        Tag::new(b"gvar"),
        Tag::new(b"GVAR"),
        Tag::new(b"HVAR"),
        Tag::new(b"VVAR"),
    ];
    if new_gpos.is_some() {
        skip.push(Tag::new(b"GPOS"));
    }
    for record in font.table_directory().table_records() {
        let tag = record.tag();
        if skip.contains(&tag) {
            continue;
        }
        if let Some(data) = font.data_for_tag(tag) {
            builder.add_raw(tag, data);
        }
    }
    Ok(builder.build())
}

fn build_gpos(font: &FontRef<'_>, plan: &GposPlan) -> Result<Option<WriteGpos>, String> {
    if plan.adjustments.is_empty() {
        return Ok(None);
    }
    let mut groups: BTreeMap<(i16, i16, i16), Vec<u16>> = BTreeMap::new();
    for adjustment in &plan.adjustments {
        if adjustment.x == 0 && adjustment.y == 0 && adjustment.advance == 0 {
            continue;
        }
        groups
            .entry((adjustment.x, adjustment.y, adjustment.advance))
            .or_default()
            .push(adjustment.glyph);
    }
    if groups.is_empty() {
        return Ok(None);
    }
    let mut new_lookups: Vec<PositionLookup> = Vec::new();
    for ((x, y, advance), mut glyphs) in groups {
        glyphs.sort_unstable();
        glyphs.dedup();
        let mut value = ValueRecord::new();
        if x != 0 {
            value = value.with_x_placement(x);
        }
        if y != 0 {
            value = value.with_y_placement(y);
        }
        if advance != 0 {
            value = value.with_x_advance(advance);
        }
        let subtables = vec![SinglePos::format_1(coverage(&glyphs)?, value)];
        let lookup: PositionLookup = Lookup::new(LookupFlag::empty(), subtables).into();
        new_lookups.push(lookup);
    }

    let mut gpos: WriteGpos = match font.gpos() {
        Ok(table) => table.to_owned_table(),
        Err(_) => WriteGpos::default(),
    };
    let mut lookups: Vec<PositionLookup> = gpos
        .lookup_list
        .as_ref()
        .map(|list| {
            list.lookups
                .iter()
                .cloned()
                .map(|marker| marker.into_inner())
                .collect()
        })
        .unwrap_or_default();
    let first_lookup =
        u16::try_from(lookups.len()).map_err(|_| "GPOS lookup overflow".to_string())?;
    let added_lookups =
        u16::try_from(new_lookups.len()).map_err(|_| "GPOS lookup overflow".to_string())?;
    lookups.extend(new_lookups);
    gpos.lookup_list.set(PositionLookupList::new(lookups));

    let mut feature_records = gpos
        .feature_list
        .as_ref()
        .map(|list| list.feature_records.clone())
        .unwrap_or_default();
    let kern_tag = Tag::new(b"kern");
    let mut feature_index = feature_records
        .iter()
        .position(|record| record.feature_tag == kern_tag);
    if feature_index.is_none() {
        let index = u16::try_from(feature_records.len())
            .map_err(|_| "GPOS feature overflow".to_string())?;
        feature_records.push(FeatureRecord::new(kern_tag, Feature::new(None, Vec::new())));
        feature_index = Some(index as usize);
    }
    let feature_slot = feature_index.unwrap();
    let feature_idx =
        u16::try_from(feature_slot).map_err(|_| "GPOS feature overflow".to_string())?;
    for offset in 0..added_lookups {
        feature_records[feature_slot]
            .feature
            .lookup_list_indices
            .push(first_lookup + offset);
    }
    gpos.feature_list.set(FeatureList::new(feature_records));

    let mut scripts = gpos
        .script_list
        .as_ref()
        .map(|list| list.script_records.clone())
        .unwrap_or_default();
    if scripts.is_empty() {
        let script = Script::new(Some(LangSys::new(vec![feature_idx])), Vec::new());
        scripts.push(ScriptRecord::new(Tag::new(b"DFLT"), script.clone()));
        scripts.push(ScriptRecord::new(Tag::new(b"latn"), script));
    } else {
        for record in &mut scripts {
            let script = &mut *record.script;
            if let Some(lang) = script.default_lang_sys.as_mut() {
                if !lang.feature_indices.contains(&feature_idx) {
                    lang.feature_indices.push(feature_idx);
                }
            }
            for lang_record in &mut script.lang_sys_records {
                let lang = &mut *lang_record.lang_sys;
                if !lang.feature_indices.contains(&feature_idx) {
                    lang.feature_indices.push(feature_idx);
                }
            }
            if script.default_lang_sys.as_ref().is_none() && script.lang_sys_records.is_empty() {
                script.default_lang_sys.set(LangSys::new(vec![feature_idx]));
            }
        }
    }
    gpos.script_list.set(ScriptList::new(scripts));
    Ok(Some(gpos))
}

fn build_post(
    font: &FontRef<'_>,
    old_count: usize,
    new_glyphs: &[NewGlyphPlan],
) -> Result<WritePost, String> {
    let Ok(read_post) = font.post() else {
        let mut p = WritePost::default();
        p.version = Version16Dot16::VERSION_3_0;
        return Ok(p);
    };
    let old: WritePost = read_post.to_owned_table();
    if old.version == Version16Dot16::VERSION_2_0 {
        let mut names: Vec<String> = Vec::with_capacity(old_count + new_glyphs.len());
        for i in 0..old_count {
            let name = read_post
                .glyph_name(GlyphId16::new(i as u16))
                .map(|s| s.to_string())
                .unwrap_or_else(|| format!("glyph{i}"));
            names.push(name);
        }
        for ng in new_glyphs {
            names.push(sanitize_glyph_name(&ng.name));
        }
        let mut p = WritePost::new_v2(names.iter().map(|s| s.as_str()));
        p.italic_angle = old.italic_angle;
        p.underline_position = old.underline_position;
        p.underline_thickness = old.underline_thickness;
        p.is_fixed_pitch = old.is_fixed_pitch;
        p.min_mem_type42 = old.min_mem_type42;
        p.max_mem_type42 = old.max_mem_type42;
        p.min_mem_type1 = old.min_mem_type1;
        p.max_mem_type1 = old.max_mem_type1;
        Ok(p)
    } else {
        let mut p = old;
        p.version = Version16Dot16::VERSION_3_0;
        p.num_glyphs = None;
        p.glyph_name_index = None;
        p.string_data = None;
        Ok(p)
    }
}

fn sanitize_glyph_name(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-' | '+'))
        .take(63)
        .collect();
    if cleaned.is_empty() {
        "unofont".to_string()
    } else {
        cleaned
    }
}

#[no_mangle]
pub unsafe extern "C" fn unofont_compile(ptr: *const u8, len: usize) -> i32 {
    let input = unsafe { std::slice::from_raw_parts(ptr, len) };
    if input.len() < 4 {
        return set_result(1, b"input too short".to_vec());
    }
    let json_len = u32::from_le_bytes([input[0], input[1], input[2], input[3]]) as usize;
    if input.len() < 4 + json_len {
        return set_result(1, b"invalid input header".to_vec());
    }
    let json_bytes = &input[4..4 + json_len];
    let font_bytes = &input[4 + json_len..];
    let json = match std::str::from_utf8(json_bytes) {
        Ok(j) => j,
        Err(e) => return set_result(1, format!("plan is not utf-8: {e}").into_bytes()),
    };
    match compile_inner(json, font_bytes) {
        Ok(bytes) => set_result(0, bytes),
        Err(e) => set_result(1, e.into_bytes()),
    }
}

// Keep imports used for type inference in some rustc versions.
#[allow(dead_code)]
fn _type_anchor(_: (FWord, UfWord, BTreeMap<u16, u16>)) {}
