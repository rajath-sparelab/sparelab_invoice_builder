import { z } from 'zod';
import {
  HealthResponseSchema,
  type CreateTemplateRequest,
  type UpdateTemplateRequest,
  type CreateTemplateVersionRequest,
} from '@sparelab/contracts';

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export interface TemplateVersion {
  id: string;
  templateId: string;
  versionNumber: number;
  schemaVersion: string;
  configuration: unknown;
  status: 'DRAFT' | 'PUBLISHED';
  createdBy: string | null;
  createdAt: string;
}

export interface Template {
  id: string;
  name: string;
  description: string | null;
  documentType: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  currentVersionId: string | null;
  currentVersion: TemplateVersion | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TemplatesListResponse {
  data: Template[];
  meta: { page: number; limit: number; total: number };
}

export interface TemplateDetailResponse {
  data: Template;
}

export interface TemplateVersionResponse {
  data: TemplateVersion;
}

export interface TemplateVersionsListResponse {
  data: TemplateVersion[];
}

export interface Document {
  id: string;
  templateId: string | null;
  templateVersionId: string;
  documentType: string;
  data: Record<string, unknown>;
  externalReference: string | null;
  documentNumber: string | null;
  status: string;
  financialYear: string | null;
  issuedAt: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface DocumentsListResponse {
  data: Document[];
  meta: { page: number; limit: number; total: number };
}

export interface SampleDataResponse {
  data: Record<string, unknown>;
}

export interface CalculateDocumentResponse {
  data: unknown;
}

export interface IssueDocumentResponse {
  data: {
    id: string;
    documentNumber: string;
    financialYear: string;
    status: string;
    issuedAt: string;
  };
}

export interface PublishResponse {
  data: { template: Template; version: TemplateVersion };
}

export interface DownloadUrlResponse {
  downloadUrl: string;
  expiresIn: number;
  filename: string;
}

export interface PdfJobResponse {
  jobId: string;
  documentId: string;
  status: string;
  createdAt: string;
  completedAt?: string;
  downloadAvailable: boolean;
  failureCategory?: string;
  sanitizedErrorMessage?: string;
}

export interface CreateTemplateResponse {
  data: { template: Template; version: TemplateVersion };
}

class ApiService {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(path: string, options?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    });

    if (!res.ok) {
      const text =
        typeof res.text === 'function' ? await res.text().catch(() => '') : '';
      throw new Error(
        `API error: ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`,
      );
    }

    if (res.status === 204) return undefined as T;

    return res.json();
  }

  async getHealth(): Promise<HealthResponse> {
    const data = await this.request<unknown>('/health');
    return HealthResponseSchema.parse(data);
  }

  /* ------------------------------------------------------------------ */
  // Templates
  /* ------------------------------------------------------------------ */

  async getTemplates(params?: {
    page?: number;
    limit?: number;
  }): Promise<TemplatesListResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const path = query.toString() ? `/templates?${query.toString()}` : '/templates';
    const data = await this.request<TemplatesListResponse>(path);
    return data;
  }

  async createTemplate(dto: CreateTemplateRequest): Promise<CreateTemplateResponse> {
    const data = await this.request<CreateTemplateResponse>('/templates', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
    return data;
  }

  async getTemplate(id: string): Promise<TemplateDetailResponse> {
    const data = await this.request<TemplateDetailResponse>(`/templates/${id}`);
    return data;
  }

  async updateTemplate(
    id: string,
    dto: UpdateTemplateRequest,
  ): Promise<TemplateDetailResponse> {
    const data = await this.request<TemplateDetailResponse>(`/templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    });
    return data;
  }

  async createVersion(
    templateId: string,
    dto: CreateTemplateVersionRequest,
  ): Promise<TemplateVersionResponse> {
    const data = await this.request<TemplateVersionResponse>(
      `/templates/${templateId}/versions`,
      {
        method: 'POST',
        body: JSON.stringify(dto),
      },
    );
    return data;
  }

  async listVersions(templateId: string): Promise<TemplateVersionsListResponse> {
    const data = await this.request<TemplateVersionsListResponse>(
      `/templates/${templateId}/versions`,
    );
    return data;
  }

  async getVersion(
    templateId: string,
    versionId: string,
  ): Promise<TemplateVersionResponse> {
    const data = await this.request<TemplateVersionResponse>(
      `/templates/${templateId}/versions/${versionId}`,
    );
    return data;
  }

  async publishVersion(
    templateId: string,
    versionId: string,
  ): Promise<PublishResponse> {
    const data = await this.request<PublishResponse>(
      `/templates/${templateId}/publish`,
      {
        method: 'POST',
        body: JSON.stringify({ versionId }),
      },
    );
    return data;
  }

  /* ------------------------------------------------------------------ */
  // Documents & sample data
  /* ------------------------------------------------------------------ */

  async getDocuments(params?: {
    page?: number;
    limit?: number;
  }): Promise<DocumentsListResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const path = query.toString()
      ? `/documents?${query.toString()}`
      : '/documents';
    return this.request<DocumentsListResponse>(path);
  }

  async getDocument(id: string): Promise<Document> {
    const data = await this.request<{ data: Document }>(
      `/documents/${encodeURIComponent(id)}`,
    );
    return data.data;
  }

  async getSampleData(documentType: string): Promise<SampleDataResponse> {
    return this.request<SampleDataResponse>(
      `/templates/sample-data/${encodeURIComponent(documentType)}`,
    );
  }

  async createDocument(dto: {
    templateVersionId: string;
    documentType: string;
    data: Record<string, unknown>;
    templateId?: string;
    externalReferenceId?: string;
    createdBy?: string;
  }): Promise<Document> {
    const data = await this.request<{ data: Document }>('/documents', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
    return data.data;
  }

  /* ------------------------------------------------------------------ */
  // Financial calculation & document issuance
  /* ------------------------------------------------------------------ */

  async calculateDocument(
    dto: {
      templateVersionId: string;
      documentType: string;
      data: Record<string, unknown>;
      templateId?: string;
      externalReferenceId?: string;
      createdBy?: string;
    },
  ): Promise<CalculateDocumentResponse> {
    return this.request<CalculateDocumentResponse>('/documents/calculate', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }

  async issueDocument(
    documentId: string,
    dto: { createdBy?: string },
  ): Promise<IssueDocumentResponse> {
    return this.request<IssueDocumentResponse>(`/documents/${encodeURIComponent(documentId)}/issue`, {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }

  /* ------------------------------------------------------------------ */
  // PDF generation jobs
  /* ------------------------------------------------------------------ */

  async createPdfJob(
    documentId: string,
    dto: { createdBy?: string },
  ): Promise<{ jobId: string; documentId: string; status: string }> {
    return this.request<{
      data: { jobId: string; documentId: string; status: string };
    }>(`/documents/${encodeURIComponent(documentId)}/pdf/jobs`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }).then((res) => res.data);
  }

  async getPdfJobStatus(
    documentId: string,
    jobId: string,
  ): Promise<PdfJobResponse> {
    return this.request<{ data: PdfJobResponse }>(
      `/documents/${encodeURIComponent(documentId)}/pdf/jobs/${encodeURIComponent(jobId)}`,
    ).then((res) => res.data);
  }

  async getPdfDownloadUrl(
    documentId: string,
    opts?: { filename?: string; expirationSeconds?: number },
  ): Promise<DownloadUrlResponse> {
    const query = new URLSearchParams();
    if (opts?.filename) query.set('filename', opts.filename);
    if (opts?.expirationSeconds) query.set('expirationSeconds', String(opts.expirationSeconds));
    const path = query.toString()
      ? `/documents/${encodeURIComponent(documentId)}/pdf?${query.toString()}`
      : `/documents/${encodeURIComponent(documentId)}/pdf`;
    return this.request<{ data: DownloadUrlResponse }>(path).then((res) => res.data);
  }

  async retryPdfJob(
    documentId: string,
    jobId: string,
    dto: { createdBy?: string },
  ): Promise<{ jobId: string; documentId: string; status: string }> {
    return this.request<{
      data: { jobId: string; documentId: string; status: string };
    }>(
      `/documents/${encodeURIComponent(documentId)}/pdf/jobs/${encodeURIComponent(jobId)}/retry`,
      {
        method: 'POST',
        body: JSON.stringify(dto),
      },
    ).then((res) => res.data);
  }

  /* ------------------------------------------------------------------ */
  // PDF generation
  /* ------------------------------------------------------------------ */

  async downloadPdf(
    templateId: string,
    dto: { data: Record<string, unknown>; configuration?: unknown; filename?: string },
  ): Promise<Blob> {
    const path = `/templates/${templateId}/pdf`;
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dto),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`API error: ${res.status} ${res.statusText}${text ? ': ' + text : ''}`);
    }

    return res.blob();
  }
}

export const apiService = new ApiService(API_BASE);
