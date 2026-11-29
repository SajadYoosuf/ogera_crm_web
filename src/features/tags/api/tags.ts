import { apiCall } from "@/lib/api/auth";

export interface Tag {
  id: number;
  name: string;
  name_key: string;
  colour: string;
}

export interface TagsResponse {
  items: Tag[];
  total: number;
}

export interface TagCreateInput {
  name: string;
  colour: string;
}

export interface TagUpdateInput {
  name?: string;
  colour?: string;
}

export const listTags = (token: string): Promise<TagsResponse> =>
  apiCall<TagsResponse>(token, "GET", "/tags");

export const createTag = (token: string, body: TagCreateInput): Promise<Tag> =>
  apiCall<Tag>(token, "POST", "/tags", body);

export const updateTag = (token: string, tagId: number, body: TagUpdateInput): Promise<Tag> =>
  apiCall<Tag>(token, "PATCH", `/tags/${tagId}`, body);

export const deleteTag = (token: string, tagId: number): Promise<void> =>
  apiCall<void>(token, "DELETE", `/tags/${tagId}`);

export const getLeadTags = (token: string, leadId: number): Promise<Tag[]> =>
  apiCall<Tag[]>(token, "GET", `/leads/${leadId}/tags`);

export const addLeadTag = (token: string, leadId: number, tagId: number): Promise<void> =>
  apiCall<void>(token, "POST", `/leads/${leadId}/tags/${tagId}`);

export const removeLeadTag = (token: string, leadId: number, tagId: number): Promise<void> =>
  apiCall<void>(token, "DELETE", `/leads/${leadId}/tags/${tagId}`);

export const getContactTags = (token: string, contactId: number): Promise<Tag[]> =>
  apiCall<Tag[]>(token, "GET", `/contacts/${contactId}/tags`);

export const addContactTag = (token: string, contactId: number, tagId: number): Promise<void> =>
  apiCall<void>(token, "POST", `/contacts/${contactId}/tags/${tagId}`);

export const removeContactTag = (token: string, contactId: number, tagId: number): Promise<void> =>
  apiCall<void>(token, "DELETE", `/contacts/${contactId}/tags/${tagId}`);
