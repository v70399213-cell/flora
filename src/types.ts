export type HealthStatus = 'Healthy' | 'Diseased';

export interface LeafDiagnosis {
  isPlant: boolean;
  commonName: string;
  scientificName: string;
  healthStatus: HealthStatus;
  diseaseIdentified: string;
  symptomsAndCauses: string[];
  treatmentAndCareTips: string[];
}

export interface SearchSource {
  title: string;
  uri: string;
}

export interface PlantSearchResult {
  answer: string;
  sources: SearchSource[];
}
