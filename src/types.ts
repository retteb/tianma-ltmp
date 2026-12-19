export interface Plot { id: string; standard_elevation_m: number; area_m2: number; census_year: number; recorded_elevations_m: number[]; dominant_species_zh: string; vegetation: string; }
export interface PlantCatalogRecord { name: string; latin_name: string; family?: string; family_latin?: string; genus?: string; genus_latin?: string; accepted_latin_name?: string; original_latin_name?: string; taxonomy_source?: string; taxonomy_source_url?: string; taxonomy_secondary_source_url?: string; taxonomy_match_status?: string; taxonomy_query_date?: string; }
export interface Taxon { id: string; name: string; latin_name: string; order: string; family: string; group: string; fauna: string; red_list_status: string; national_grade: string; endemic: boolean; identified: boolean; recorded_elevations_m: number[]; family_latin?: string; genus?: string; genus_latin?: string; accepted_latin_name?: string; original_latin_name?: string; taxonomy_source?: string; taxonomy_source_url?: string; taxonomy_secondary_source_url?: string; taxonomy_match_status?: string; taxonomy_query_date?: string; }
export interface MediaRecord { species_name: string; src: string; thumbnail_src: string; width: number; height: number; alt_text: string; attribution: string; review_state: string; }
export interface EnvironmentRecord { plot_id: string; iso_year: number; iso_week: number; week_start: string; metric: string; mean: number | null; }
export interface GrowthRecord { plot_id: string; date: string; species: string; tree_key: string; dbh_cm: number; standard_elevation_m: number; recorded_elevation_m: number; }
export interface MapPoint { plot_id: string; elevation: number; coordinates: [number, number]; }
export interface WoodyDiversity { elevation: number; richness: number; shannon: number; simpson: number; evenness: number; }
export interface AnimalGradient { elevation: number; mammals: number; terrestrial_birds: number; }
export interface EnvironmentGradient { elevation: number; air_temperature: number; relative_humidity: number; }
export interface SoilGradient { elevation: number; ph: number; total_nitrogen: number; total_phosphorus: number; organic_carbon: number; total_potassium: number; ammonium_nitrogen: number; nitrate_nitrogen: number; }
export interface BryophyteElevation { plot_id: string; elevation: number; recorded_elevation_m: number; richness: number; }
export interface BryophyteDistribution { name: string; latin_name: string; presence: number[]; }
export interface BryophyteGradientData { elevations: BryophyteElevation[]; species: BryophyteDistribution[]; }
export interface GrowthGradient { plot_id: string; elevation: number; year: number; tree_count: number; phenology_tree_count: number; agr_cm_year: number; start_day: number | null; end_day: number | null; start_date: string | null; end_date: string | null; }
export interface GradientData {
  vegetation: { plot_id: string; elevation: number; vegetation: string; dominant_species: string }[];
  map_points: MapPoint[];
  woody_diversity: WoodyDiversity[];
  animals: AnimalGradient[];
  beetles: {
    total: number;
    sites: { plot_id: string; elevation: number; richness: number }[];
  };
  environment: EnvironmentGradient[];
  soil: SoilGradient[];
  bryophytes: BryophyteGradientData;
  growth: GrowthGradient[];
  sources: { vegetation: string; woody: string; animals: string; environment: string; soil: string; bryophytes: string; growth: string };
}

export interface AnnualSpeciesGrowthSummary { plot_id: string; year: number; species: string; min: number; q1: number; median: number; q3: number; max: number; tree_count: number; }

export interface FunctionalTrait { name: string; latin_name: string; leaf_area_cm2: number; specific_leaf_area_cm2_g: number; leaf_nitrogen_percent: number; leaf_phosphorus_g_kg: number; vessel_diameter_um: number; parenchyma_percent: number; }
export interface FunctionalTraitData {
  traits: FunctionalTrait[];
  pca: {
    scores: { name: string; pc1: number; pc2: number }[];
    loadings: { trait: string; pc1: number; pc2: number }[];
    explained_variance: number[];
  };
}

export type SpeciesElevationGroupId = "woody" | "bryophytes" | "birds" | "mammals" | "beetles";

export interface SpeciesElevationPlotRecord {
  plot_id: string;
  elevation: number;
}

export interface SpeciesElevationRecord {
  id: string;
  name: string;
  latin_name: string;
  records: SpeciesElevationPlotRecord[];
}

export interface SpeciesElevationGroup {
  label: string;
  period: string;
  species: SpeciesElevationRecord[];
}

export interface SpeciesElevationData {
  groups: Record<SpeciesElevationGroupId, SpeciesElevationGroup>;
}
