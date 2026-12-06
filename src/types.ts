export interface Plot { id: string; standard_elevation_m: number; area_m2: number; census_year: number; recorded_elevations_m: number[]; dominant_species_zh: string; vegetation: string; }
export interface Taxon { id: string; name: string; latin_name: string; order: string; family: string; group: string; fauna: string; red_list_status: string; national_grade: string; endemic: boolean; identified: boolean; recorded_elevations_m: number[]; }
export interface MediaRecord { species_name: string; src: string; thumbnail_src: string; width: number; height: number; alt_text: string; attribution: string; review_state: string; }
export interface EnvironmentRecord { plot_id: string; date: string; month?: string; metric: string; mean: number | null; min: number | null; max: number | null; valid_count: number; expected_count: number; coverage: number; standard_elevation_m: number; recorded_elevations_m: number[]; quality_flags: string[]; }
export interface GrowthRecord { plot_id: string; date: string; species: string; tree_key: string; dbh_cm: number; standard_elevation_m: number; recorded_elevation_m: number; }
export interface MapPoint { plot_id: string; elevation: number; coordinates: [number, number]; }
export interface WoodyDiversity { elevation: number; richness: number; shannon: number; simpson: number; evenness: number; }
export interface AnimalGradient { elevation: number; mammals: number; terrestrial_birds: number; }
export interface EnvironmentGradient { elevation: number; air_temperature: number; relative_humidity: number; }
export interface GrowthGradient { plot_id: string; elevation: number; year: number; tree_count: number; phenology_tree_count: number; agr_cm_year: number; start_day: number | null; end_day: number | null; start_date: string | null; end_date: string | null; }
export interface GradientData {
  vegetation: { plot_id: string; elevation: number; vegetation: string; dominant_species: string }[];
  map_points: MapPoint[];
  woody_diversity: WoodyDiversity[];
  animals: AnimalGradient[];
  environment: EnvironmentGradient[];
  growth: GrowthGradient[];
  sources: { vegetation: string; woody: string; animals: string; environment: string; growth: string };
}

export interface AnnualSpeciesGrowthSummary { plot_id: string; year: number; species: string; min: number; q1: number; median: number; q3: number; max: number; tree_count: number; }
