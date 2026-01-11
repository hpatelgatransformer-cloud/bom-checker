
export interface ExtractedTableData {
  headers: string[];
  rows: string[][];
}

export interface SheetData {
  sheetNumber: string;
  table: ExtractedTableData;
}

export interface ExtractionResult {
  jobNumber: string | null;
  drawingNumber: string | null;
  sheets: SheetData[];
  error?: string;
}

export interface GRMSRow {
  sl_no: string;
  vtc_part_no: string;
  qty: string;
  sheet: string;
  device_id: string;
  description?: string; // Added for CT info extraction
}

export interface GRMSResult {
  rows: GRMSRow[];
  error?: string;
}

export enum FileType {
  PDF = 'application/pdf',
  EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
}

export type ComparisonStatus = 
  | 'MATCH' 
  | 'QTY_MISMATCH' 
  | 'MISSING_IN_GRMS' 
  | 'EXTRA_IN_GRMS' 
  | 'MATCH_SUBPART'    // Found in GRMS, linked to a PDF Main Part
  | 'MISSING_SUBPART'  // Required by PDF Main Part, missing in GRMS
  | 'UNKNOWN';

export interface ComparisonItem {
  status: ComparisonStatus;
  pdfQty: number;
  grmsQty: number;
  parentPart?: string; // If this is a subpart, which main part required it?
}

export type ComparisonMap = Map<string, ComparisonItem>;

// Map Main Part -> Set of Sub Parts
export type BOMMap = Map<string, Set<string>>;

export interface CTValidationErrors {
  id?: boolean;
  od?: boolean;
  ht?: boolean;
  weight?: boolean;
  ratioType?: boolean;
  partNo?: boolean;
}

export interface CTDetailRow {
  location: string;
  id: string;
  od: string;
  ht: string;
  weight: string;
  ratioType: string;
  ctRatio: string;
  partNo: string;
  cableLength: string;
  qtyPerPhase: string;
  fullDescription?: string; // For template columns like AL
  validationErrors?: CTValidationErrors;
}

export interface XFMRValidationErrors {
  qty?: boolean;
  partNo?: boolean;
  make?: boolean;
}

export interface XFMRAccessoryRow {
  name: string;
  location: string;
  qty: string;
  noOfContacts: string;
  catPartNo: string;
  make: string;
  comments: string;
  newPart: string;
  validationErrors?: XFMRValidationErrors;
}
