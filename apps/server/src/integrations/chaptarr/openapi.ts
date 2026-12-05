// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichier généré par tools/generate-openapi-types.js depuis la spécification
// OpenAPI de Chaptarr/chaptarr v0.9.1000 (API 1.0.0). Ne pas modifier à la main :
// make openapi SERVICE=chaptarr

export interface paths {
    "/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    path: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/{path}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    path: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiInfoResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AuthorResource"][];
                        "text/json": components["schemas"]["AuthorResource"][];
                        "text/plain": components["schemas"]["AuthorResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: {
                    mediaType?: string;
                    queueIfUnavailable?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["AuthorResource"];
                    "application/json": components["schemas"]["AuthorResource"];
                    "text/json": components["schemas"]["AuthorResource"];
                };
            };
            responses: {
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/plain": components["schemas"]["ProviderAmbiguityResource"];
                    };
                };
                /** @description Unprocessable Content */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/{authorId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    authorId: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AuthorResource"];
                        "text/json": components["schemas"]["AuthorResource"];
                        "text/plain": components["schemas"]["AuthorResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AuthorResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: {
                    mediaType?: string;
                    moveFiles?: boolean;
                };
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["AuthorResource"];
                    "application/json": components["schemas"]["AuthorResource"];
                    "text/json": components["schemas"]["AuthorResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AuthorResource"];
                        "text/json": components["schemas"]["AuthorResource"];
                        "text/plain": components["schemas"]["AuthorResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: {
                    addImportListExclusion?: boolean;
                    applyToBothFormats?: boolean;
                    deleteFiles?: boolean;
                    deleteOtherAuthorsFiles?: boolean;
                    mediaType?: string;
                    readdAuthor?: boolean;
                };
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/{id}/downloadmedia": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceDownload?: boolean;
                };
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/{id}/loadimage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["LoadImageRequest"];
                    "application/json": components["schemas"]["LoadImageRequest"];
                    "text/json": components["schemas"]["LoadImageRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LoadImageResponseResource"];
                        "text/json": components["schemas"]["LoadImageResponseResource"];
                        "text/plain": components["schemas"]["LoadImageResponseResource"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Internal Server Error */
                500: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Bad Gateway */
                502: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LoadImageResponseResource"];
                        "text/json": components["schemas"]["LoadImageResponseResource"];
                        "text/plain": components["schemas"]["LoadImageResponseResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/{id}/monitor/{mediaType}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                    mediaType: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["MonitoringResource"];
                    "application/json": components["schemas"]["MonitoringResource"];
                    "text/json": components["schemas"]["MonitoringResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/{id}/primaryphoto": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["SetPrimaryPhotoRequest"];
                    "application/json": components["schemas"]["SetPrimaryPhotoRequest"];
                    "text/json": components["schemas"]["SetPrimaryPhotoRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/{id}/selectedmediatype/{mediaType}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                    mediaType: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/{id}/size/{mediaType}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                    mediaType: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": number;
                        "text/json": number;
                        "text/plain": number;
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/deletepreview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["AuthorEditorResource"];
                    "application/json": components["schemas"]["AuthorEditorResource"];
                    "text/json": components["schemas"]["AuthorEditorResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AuthorDeletionPreview"];
                        "text/json": components["schemas"]["AuthorDeletionPreview"];
                        "text/plain": components["schemas"]["AuthorDeletionPreview"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/editor": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["AuthorEditorResource"];
                    "application/json": components["schemas"]["AuthorEditorResource"];
                    "text/json": components["schemas"]["AuthorEditorResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: {
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["AuthorEditorResource"];
                    "application/json": components["schemas"]["AuthorEditorResource"];
                    "text/json": components["schemas"]["AuthorEditorResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["AuthorImportResource"];
                    "application/json": components["schemas"]["AuthorImportResource"];
                    "text/json": components["schemas"]["AuthorImportResource"];
                };
            };
            responses: {
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/plain": components["schemas"]["ProviderAmbiguityResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/author/lookup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    term?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AuthorResource"][];
                        "text/json": components["schemas"]["AuthorResource"][];
                        "text/plain": components["schemas"]["AuthorResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/blocklist": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    page?: number;
                    pageSize?: number;
                    sortDirection?: components["schemas"]["SortDirection"];
                    sortKey?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BlocklistResourcePagingResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/blocklist/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/blocklist/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BlocklistBulkResource"];
                    "application/json": components["schemas"]["BlocklistBulkResource"];
                    "text/json": components["schemas"]["BlocklistBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    authorId?: number;
                    bookId?: string;
                    bookIds?: number[];
                    include?: string;
                    includeAllAuthorBooks?: boolean;
                    mediaType?: string;
                    monitored?: boolean;
                    titleSlug?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResource"][];
                        "text/json": components["schemas"]["BookResource"][];
                        "text/plain": components["schemas"]["BookResource"][];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BookResource"];
                    "application/json": components["schemas"]["BookResource"];
                    "text/json": components["schemas"]["BookResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResource"];
                        "text/json": components["schemas"]["BookResource"];
                        "text/plain": components["schemas"]["BookResource"];
                    };
                };
            };
        };
        post: {
            parameters: {
                query?: {
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BookResource"];
                    "application/json": components["schemas"]["BookResource"];
                    "text/json": components["schemas"]["BookResource"];
                };
            };
            responses: {
                /** @description Accepted */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PendingBookRequestResource"];
                        "text/json": components["schemas"]["PendingBookRequestResource"];
                        "text/plain": components["schemas"]["PendingBookRequestResource"];
                    };
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/plain": components["schemas"]["ProviderAmbiguityResource"];
                    };
                };
                /** @description Unprocessable Content */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/{bookId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    bookId: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResource"];
                        "text/json": components["schemas"]["BookResource"];
                        "text/plain": components["schemas"]["BookResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/{bookId}/siblings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    bookId: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookSiblingDeleteInfoResource"];
                        "text/json": components["schemas"]["BookSiblingDeleteInfoResource"];
                        "text/plain": components["schemas"]["BookSiblingDeleteInfoResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BookResource"];
                    "application/json": components["schemas"]["BookResource"];
                    "text/json": components["schemas"]["BookResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResource"];
                        "text/json": components["schemas"]["BookResource"];
                        "text/plain": components["schemas"]["BookResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: {
                    addImportListExclusion?: boolean;
                    applyToBothFormats?: boolean;
                    deleteFiles?: boolean;
                };
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/{id}/downloadmedia": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceDownload?: boolean;
                };
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/{id}/editions/wanted": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["AddWantedEditionRequest"];
                    "application/json": components["schemas"]["AddWantedEditionRequest"];
                    "text/json": components["schemas"]["AddWantedEditionRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResource"];
                        "text/json": components["schemas"]["BookResource"];
                        "text/plain": components["schemas"]["BookResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/{id}/overview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/buckets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    downloaded?: boolean;
                    includeUnmonitored?: boolean;
                    library?: boolean;
                    mediaType?: string;
                    missing?: boolean;
                    monitored?: boolean;
                    sortDirection?: string;
                    sortKey?: string;
                    wanted?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookBucketResource"];
                        "text/json": components["schemas"]["BookBucketResource"];
                        "text/plain": components["schemas"]["BookBucketResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/editor": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BookEditorResource"];
                    "application/json": components["schemas"]["BookEditorResource"];
                    "text/json": components["schemas"]["BookEditorResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BookEditorResource"];
                    "application/json": components["schemas"]["BookEditorResource"];
                    "text/json": components["schemas"]["BookEditorResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/ids": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    downloaded?: boolean;
                    includeUnmonitored?: boolean;
                    library?: boolean;
                    mediaType?: string;
                    missing?: boolean;
                    monitored?: boolean;
                    wanted?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": number[];
                        "text/json": number[];
                        "text/plain": number[];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BookImportResource"];
                    "application/json": components["schemas"]["BookImportResource"];
                    "text/json": components["schemas"]["BookImportResource"];
                };
            };
            responses: {
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/plain": components["schemas"]["ProviderAmbiguityResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/lookup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query: {
                    /** @description Optional audiobook or ebook scope. A Readarr facade's media scope takes precedence. Omitted native scope returns all eligible media rows and copies. */
                    mediaType?: string;
                    /** @description Title search or provider ID. hc: and gr: select works; hc-ed:, hc:edition: and gr-ed: select editions. Native edition:N retains legacy Goodreads edition lookup. Facade work:N and edition:N use the route's provider dialect. */
                    term: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResource"][];
                        "text/json": components["schemas"]["BookResource"][];
                        "text/plain": components["schemas"]["BookResource"][];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/monitor": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BooksMonitoredResource"];
                    "application/json": components["schemas"]["BooksMonitoredResource"];
                    "text/json": components["schemas"]["BooksMonitoredResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/book/paged": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    downloaded?: boolean;
                    include?: string;
                    includeUnmonitored?: boolean;
                    library?: boolean;
                    mediaType?: string;
                    missing?: boolean;
                    monitored?: boolean;
                    offset?: number;
                    pageSize?: number;
                    sortDirection?: string;
                    sortKey?: string;
                    wanted?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PagedBookApiResource"];
                        "text/json": components["schemas"]["PagedBookApiResource"];
                        "text/plain": components["schemas"]["PagedBookApiResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/bookfile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    authorId?: number;
                    bookFileIds?: number[];
                    bookId?: number[];
                    mediaType?: string;
                    unmapped?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookFileResource"][];
                        "text/json": components["schemas"]["BookFileResource"][];
                        "text/plain": components["schemas"]["BookFileResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/bookfile/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookFileResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BookFileResource"];
                    "application/json": components["schemas"]["BookFileResource"];
                    "text/json": components["schemas"]["BookFileResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookFileResource"];
                        "text/json": components["schemas"]["BookFileResource"];
                        "text/plain": components["schemas"]["BookFileResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/bookfile/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BookFileListResource"];
                    "application/json": components["schemas"]["BookFileListResource"];
                    "text/json": components["schemas"]["BookFileListResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/bookfile/deletepreview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BookFileDeletePreviewRequest"];
                    "application/json": components["schemas"]["BookFileDeletePreviewRequest"];
                    "text/json": components["schemas"]["BookFileDeletePreviewRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookFileDeletePreviewResource"];
                        "text/json": components["schemas"]["BookFileDeletePreviewResource"];
                        "text/plain": components["schemas"]["BookFileDeletePreviewResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/bookfile/editor": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BookFileListResource"];
                    "application/json": components["schemas"]["BookFileListResource"];
                    "text/json": components["schemas"]["BookFileListResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/bookshelf": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["BookshelfResource"];
                    "application/json": components["schemas"]["BookshelfResource"];
                    "text/json": components["schemas"]["BookshelfResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/calendar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    end?: string;
                    includeAuthor?: boolean;
                    start?: string;
                    unmonitored?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResource"][];
                        "text/json": components["schemas"]["BookResource"][];
                        "text/plain": components["schemas"]["BookResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/calendar/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/command": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CommandResource"][];
                        "text/json": components["schemas"]["CommandResource"][];
                        "text/plain": components["schemas"]["CommandResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["CommandResource"];
                    "application/json": components["schemas"]["CommandResource"];
                    "text/json": components["schemas"]["CommandResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CommandResource"];
                        "text/json": components["schemas"]["CommandResource"];
                        "text/plain": components["schemas"]["CommandResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/command/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CommandResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/command/{id}/pause": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/command/{id}/resume": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/command/cancel/all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": number;
                        "text/json": number;
                        "text/plain": number;
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/command/pause/all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": number;
                        "text/json": number;
                        "text/plain": number;
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/command/resume/all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": number;
                        "text/json": number;
                        "text/plain": number;
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/conversion": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ConversionConfigResource"];
                        "text/json": components["schemas"]["ConversionConfigResource"];
                        "text/plain": components["schemas"]["ConversionConfigResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/conversion/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ConversionConfigResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ConversionConfigResource"];
                    "application/json": components["schemas"]["ConversionConfigResource"];
                    "text/json": components["schemas"]["ConversionConfigResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ConversionConfigResource"];
                        "text/json": components["schemas"]["ConversionConfigResource"];
                        "text/plain": components["schemas"]["ConversionConfigResource"];
                    };
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/development": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DevelopmentConfigResource"];
                        "text/json": components["schemas"]["DevelopmentConfigResource"];
                        "text/plain": components["schemas"]["DevelopmentConfigResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/development/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DevelopmentConfigResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["DevelopmentConfigResource"];
                    "application/json": components["schemas"]["DevelopmentConfigResource"];
                    "text/json": components["schemas"]["DevelopmentConfigResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DevelopmentConfigResource"];
                        "text/json": components["schemas"]["DevelopmentConfigResource"];
                        "text/plain": components["schemas"]["DevelopmentConfigResource"];
                    };
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/development/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["DevelopmentConfigResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/downloadclient": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DownloadClientConfigResource"];
                        "text/json": components["schemas"]["DownloadClientConfigResource"];
                        "text/plain": components["schemas"]["DownloadClientConfigResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/downloadclient/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DownloadClientConfigResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["DownloadClientConfigResource"];
                    "application/json": components["schemas"]["DownloadClientConfigResource"];
                    "text/json": components["schemas"]["DownloadClientConfigResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DownloadClientConfigResource"];
                        "text/json": components["schemas"]["DownloadClientConfigResource"];
                        "text/plain": components["schemas"]["DownloadClientConfigResource"];
                    };
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/hardcover": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HardcoverConfigResource"];
                        "text/json": components["schemas"]["HardcoverConfigResource"];
                        "text/plain": components["schemas"]["HardcoverConfigResource"];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["HardcoverTokenRequest"];
                    "application/json": components["schemas"]["HardcoverTokenRequest"];
                    "text/json": components["schemas"]["HardcoverTokenRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiSuccessResource"];
                        "text/json": components["schemas"]["ApiSuccessResource"];
                        "text/plain": components["schemas"]["ApiSuccessResource"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Internal Server Error */
                500: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiSuccessResource"];
                        "text/json": components["schemas"]["ApiSuccessResource"];
                        "text/plain": components["schemas"]["ApiSuccessResource"];
                    };
                };
                /** @description Internal Server Error */
                500: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/host": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HostConfigResource"];
                        "text/json": components["schemas"]["HostConfigResource"];
                        "text/plain": components["schemas"]["HostConfigResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/host/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HostConfigResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["HostConfigResource"];
                    "application/json": components["schemas"]["HostConfigResource"];
                    "text/json": components["schemas"]["HostConfigResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HostConfigResource"];
                        "text/json": components["schemas"]["HostConfigResource"];
                        "text/plain": components["schemas"]["HostConfigResource"];
                    };
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/host/test/proxy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["ProxyTestRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProxyTestResult"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/indexer": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["IndexerConfigResource"];
                        "text/json": components["schemas"]["IndexerConfigResource"];
                        "text/plain": components["schemas"]["IndexerConfigResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/indexer/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["IndexerConfigResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["IndexerConfigResource"];
                    "application/json": components["schemas"]["IndexerConfigResource"];
                    "text/json": components["schemas"]["IndexerConfigResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["IndexerConfigResource"];
                        "text/json": components["schemas"]["IndexerConfigResource"];
                        "text/plain": components["schemas"]["IndexerConfigResource"];
                    };
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/mediamanagement": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MediaManagementConfigResource"];
                        "text/json": components["schemas"]["MediaManagementConfigResource"];
                        "text/plain": components["schemas"]["MediaManagementConfigResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/mediamanagement/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MediaManagementConfigResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["MediaManagementConfigResource"];
                    "application/json": components["schemas"]["MediaManagementConfigResource"];
                    "text/json": components["schemas"]["MediaManagementConfigResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MediaManagementConfigResource"];
                        "text/json": components["schemas"]["MediaManagementConfigResource"];
                        "text/plain": components["schemas"]["MediaManagementConfigResource"];
                    };
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/mediamanagement/covercleanup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookCoverCleanupResource"];
                        "text/json": components["schemas"]["BookCoverCleanupResource"];
                        "text/plain": components["schemas"]["BookCoverCleanupResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/metadataprovider": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataProviderConfigResource"];
                        "text/json": components["schemas"]["MetadataProviderConfigResource"];
                        "text/plain": components["schemas"]["MetadataProviderConfigResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/metadataprovider/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataProviderConfigResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["MetadataProviderConfigResource"];
                    "application/json": components["schemas"]["MetadataProviderConfigResource"];
                    "text/json": components["schemas"]["MetadataProviderConfigResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataProviderConfigResource"];
                        "text/json": components["schemas"]["MetadataProviderConfigResource"];
                        "text/plain": components["schemas"]["MetadataProviderConfigResource"];
                    };
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/naming": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["NamingConfigResource"];
                        "text/json": components["schemas"]["NamingConfigResource"];
                        "text/plain": components["schemas"]["NamingConfigResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/naming-pattern/compile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["CompileRequest"];
                    "application/json": components["schemas"]["CompileRequest"];
                    "text/json": components["schemas"]["CompileRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/naming-pattern/decompile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["DecompileRequest"];
                    "application/json": components["schemas"]["DecompileRequest"];
                    "text/json": components["schemas"]["DecompileRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/naming-pattern/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["PreviewRequest"];
                    "application/json": components["schemas"]["PreviewRequest"];
                    "text/json": components["schemas"]["PreviewRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/naming-pattern/validate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ValidateRequest"];
                    "application/json": components["schemas"]["ValidateRequest"];
                    "text/json": components["schemas"]["ValidateRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/naming/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["NamingConfigResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["NamingConfigResource"];
                    "application/json": components["schemas"]["NamingConfigResource"];
                    "text/json": components["schemas"]["NamingConfigResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["NamingConfigResource"];
                        "text/json": components["schemas"]["NamingConfigResource"];
                        "text/plain": components["schemas"]["NamingConfigResource"];
                    };
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/naming/examples": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    authorFolderFormat?: string;
                    colonReplacementFormat?: number;
                    ebookAuthorFolderFormat?: string;
                    ebookColonReplacementFormat?: number;
                    ebookRenameBooks?: boolean;
                    ebookReplaceIllegalCharacters?: boolean;
                    ebookStandardBookFormat?: string;
                    id?: number;
                    includeAuthorName?: boolean;
                    includeBookTitle?: boolean;
                    includeQuality?: boolean;
                    mediaType?: string;
                    numberStyle?: string;
                    renameBooks?: boolean;
                    replaceIllegalCharacters?: boolean;
                    replaceSpaces?: boolean;
                    resourceName?: string;
                    separator?: string;
                    standardBookFormat?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/ui": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["UiConfigResource"];
                        "text/json": components["schemas"]["UiConfigResource"];
                        "text/plain": components["schemas"]["UiConfigResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/config/ui/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["UiConfigResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["UiConfigResource"];
                    "application/json": components["schemas"]["UiConfigResource"];
                    "text/json": components["schemas"]["UiConfigResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["UiConfigResource"];
                        "text/json": components["schemas"]["UiConfigResource"];
                        "text/plain": components["schemas"]["UiConfigResource"];
                    };
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/customfilter": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CustomFilterResource"][];
                        "text/json": components["schemas"]["CustomFilterResource"][];
                        "text/plain": components["schemas"]["CustomFilterResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["CustomFilterResource"];
                    "application/json": components["schemas"]["CustomFilterResource"];
                    "text/json": components["schemas"]["CustomFilterResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CustomFilterResource"];
                        "text/json": components["schemas"]["CustomFilterResource"];
                        "text/plain": components["schemas"]["CustomFilterResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/customfilter/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CustomFilterResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["CustomFilterResource"];
                    "application/json": components["schemas"]["CustomFilterResource"];
                    "text/json": components["schemas"]["CustomFilterResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CustomFilterResource"];
                        "text/json": components["schemas"]["CustomFilterResource"];
                        "text/plain": components["schemas"]["CustomFilterResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/customformat": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CustomFormatResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["CustomFormatResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CustomFormatResource"];
                        "text/json": components["schemas"]["CustomFormatResource"];
                        "text/plain": components["schemas"]["CustomFormatResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/customformat/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CustomFormatResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["CustomFormatResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CustomFormatResource"];
                        "text/json": components["schemas"]["CustomFormatResource"];
                        "text/plain": components["schemas"]["CustomFormatResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/customformat/schema": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/delayprofile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DelayProfileResource"][];
                        "text/json": components["schemas"]["DelayProfileResource"][];
                        "text/plain": components["schemas"]["DelayProfileResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["DelayProfileResource"];
                    "application/json": components["schemas"]["DelayProfileResource"];
                    "text/json": components["schemas"]["DelayProfileResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DelayProfileResource"];
                        "text/json": components["schemas"]["DelayProfileResource"];
                        "text/plain": components["schemas"]["DelayProfileResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/delayprofile/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DelayProfileResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["DelayProfileResource"];
                    "application/json": components["schemas"]["DelayProfileResource"];
                    "text/json": components["schemas"]["DelayProfileResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DelayProfileResource"];
                        "text/json": components["schemas"]["DelayProfileResource"];
                        "text/plain": components["schemas"]["DelayProfileResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/delayprofile/reorder/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: {
                    afterId?: number;
                };
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/diskspace": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DiskSpaceResource"][];
                        "text/json": components["schemas"]["DiskSpaceResource"][];
                        "text/plain": components["schemas"]["DiskSpaceResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/downloadclient": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DownloadClientResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceSave?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["DownloadClientResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DownloadClientResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/downloadclient/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DownloadClientResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: {
                    forceSave?: boolean;
                };
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["DownloadClientResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DownloadClientResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/downloadclient/action/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["DownloadClientResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/downloadclient/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["DownloadClientBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DownloadClientResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["DownloadClientBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/downloadclient/schema": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DownloadClientResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/downloadclient/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceTest?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["DownloadClientResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/downloadclient/testall": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/edition": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    bookId?: number[];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["EditionResource"][];
                        "text/json": components["schemas"]["EditionResource"][];
                        "text/plain": components["schemas"]["EditionResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/filesystem": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    allowFoldersWithoutTrailingSlashes?: boolean;
                    includeFiles?: boolean;
                    path?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/filesystem/mediafiles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    path?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/filesystem/type": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    path?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HealthResource"][];
                        "text/json": components["schemas"]["HealthResource"][];
                        "text/plain": components["schemas"]["HealthResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/history": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    bookId?: number;
                    downloadId?: string;
                    eventType?: number[];
                    includeAuthor?: boolean;
                    includeBook?: boolean;
                    mediaType?: string;
                    page?: number;
                    pageSize?: number;
                    sortDirection?: components["schemas"]["SortDirection"];
                    sortKey?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HistoryResourcePagingResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/history/author": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    authorId?: number;
                    bookId?: number;
                    eventType?: components["schemas"]["EntityHistoryEventType"];
                    includeAuthor?: boolean;
                    includeBook?: boolean;
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HistoryResource"][];
                        "text/json": components["schemas"]["HistoryResource"][];
                        "text/plain": components["schemas"]["HistoryResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/history/failed/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/history/since": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    date?: string;
                    eventType?: components["schemas"]["EntityHistoryEventType"];
                    includeAuthor?: boolean;
                    includeBook?: boolean;
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HistoryResource"][];
                        "text/json": components["schemas"]["HistoryResource"][];
                        "text/plain": components["schemas"]["HistoryResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ignored": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    page?: number;
                    pageSize?: number;
                    sortDirection?: components["schemas"]["SortDirection"];
                    sortKey?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["IgnoredDownloadResourcePagingResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ignored/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ignored/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["IgnoredDownloadBulkResource"];
                    "application/json": components["schemas"]["IgnoredDownloadBulkResource"];
                    "text/json": components["schemas"]["IgnoredDownloadBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/importlist": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImportListResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceSave?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["ImportListResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImportListResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/importlist/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImportListResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: {
                    forceSave?: boolean;
                };
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["ImportListResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImportListResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/importlist/action/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["ImportListResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/importlist/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["ImportListBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImportListResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["ImportListBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/importlist/schema": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImportListResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/importlist/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceTest?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["ImportListResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/importlist/testall": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/importlistexclusion": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImportListExclusionResource"][];
                        "text/json": components["schemas"]["ImportListExclusionResource"][];
                        "text/plain": components["schemas"]["ImportListExclusionResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ImportListExclusionResource"];
                    "application/json": components["schemas"]["ImportListExclusionResource"];
                    "text/json": components["schemas"]["ImportListExclusionResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImportListExclusionResource"];
                        "text/json": components["schemas"]["ImportListExclusionResource"];
                        "text/plain": components["schemas"]["ImportListExclusionResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/importlistexclusion/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImportListExclusionResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ImportListExclusionResource"];
                    "application/json": components["schemas"]["ImportListExclusionResource"];
                    "text/json": components["schemas"]["ImportListExclusionResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImportListExclusionResource"];
                        "text/json": components["schemas"]["ImportListExclusionResource"];
                        "text/plain": components["schemas"]["ImportListExclusionResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/importlistexclusion/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ImportListExclusionBulkResource"];
                    "application/json": components["schemas"]["ImportListExclusionBulkResource"];
                    "text/json": components["schemas"]["ImportListExclusionBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/indexer": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["IndexerResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceSave?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["IndexerResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["IndexerResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/indexer/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["IndexerResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: {
                    forceSave?: boolean;
                };
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["IndexerResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["IndexerResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/indexer/action/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["IndexerResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/indexer/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["IndexerBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["IndexerResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["IndexerBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/indexer/schema": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["IndexerResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/indexer/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceTest?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["IndexerResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/indexer/testall": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/indexerflag": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["IndexerFlagResource"][];
                        "text/json": components["schemas"]["IndexerFlagResource"][];
                        "text/plain": components["schemas"]["IndexerFlagResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/language": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LanguageResource"][];
                        "text/json": components["schemas"]["LanguageResource"][];
                        "text/plain": components["schemas"]["LanguageResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/language/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LanguageResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/library/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    limit?: number;
                    term?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LibrarySearchResult"];
                        "text/json": components["schemas"]["LibrarySearchResult"];
                        "text/plain": components["schemas"]["LibrarySearchResult"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/localization": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": string;
                        "text/json": string;
                        "text/plain": string;
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/log": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    level?: string;
                    page?: number;
                    pageSize?: number;
                    sortDirection?: components["schemas"]["SortDirection"];
                    sortKey?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LogResourcePagingResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/log/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LogFileResource"][];
                        "text/json": components["schemas"]["LogFileResource"][];
                        "text/plain": components["schemas"]["LogFileResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/log/file/{filename}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    filename: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/log/file/update": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LogFileResource"][];
                        "text/json": components["schemas"]["LogFileResource"][];
                        "text/plain": components["schemas"]["LogFileResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/log/file/update/{filename}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    filename: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/manualimport": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    authorId?: number;
                    bookFileIds?: number[];
                    downloadId?: string;
                    filterExistingFiles?: boolean;
                    folder?: string;
                    mediaType?: string;
                    replaceExistingFiles?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ManualImportResource"][];
                        "text/json": components["schemas"]["ManualImportResource"][];
                        "text/plain": components["schemas"]["ManualImportResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ManualImportUpdateResource"][];
                    "application/json": components["schemas"]["ManualImportUpdateResource"][];
                    "text/json": components["schemas"]["ManualImportUpdateResource"][];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/manualimport/replacementfiles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ManualImportReplacementRequest"];
                    "application/json": components["schemas"]["ManualImportReplacementRequest"];
                    "text/json": components["schemas"]["ManualImportReplacementRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ManualImportReplacementFile"][];
                        "text/json": components["schemas"]["ManualImportReplacementFile"][];
                        "text/plain": components["schemas"]["ManualImportReplacementFile"][];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/matchinglog/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["SendMatchingLogsCommand"];
                    "application/json": components["schemas"]["SendMatchingLogsCommand"];
                    "text/json": components["schemas"]["SendMatchingLogsCommand"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MatchingLogPreviewResource"];
                        "text/json": components["schemas"]["MatchingLogPreviewResource"];
                        "text/plain": components["schemas"]["MatchingLogPreviewResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/mediacover/{authorId}/{filename}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    authorId: number;
                    filename: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/mediacover/author/{authorId}/{filename}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    authorId: number;
                    filename: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/mediacover/book/{bookId}/{filename}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    bookId: number;
                    filename: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/mediacover/books/{bookId}/{filename}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    bookId: number;
                    filename: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/metadata": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceSave?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["MetadataResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/metadata/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: {
                    forceSave?: boolean;
                };
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["MetadataResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/metadata/action/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["MetadataResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/metadata/schema": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/metadata/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceTest?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["MetadataResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/metadata/testall": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/metadataprofile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataProfileResource"][];
                        "text/json": components["schemas"]["MetadataProfileResource"][];
                        "text/plain": components["schemas"]["MetadataProfileResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["MetadataProfileResource"];
                    "application/json": components["schemas"]["MetadataProfileResource"];
                    "text/json": components["schemas"]["MetadataProfileResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataProfileResource"];
                        "text/json": components["schemas"]["MetadataProfileResource"];
                        "text/plain": components["schemas"]["MetadataProfileResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/metadataprofile/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataProfileResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["MetadataProfileResource"];
                    "application/json": components["schemas"]["MetadataProfileResource"];
                    "text/json": components["schemas"]["MetadataProfileResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataProfileResource"];
                        "text/json": components["schemas"]["MetadataProfileResource"];
                        "text/plain": components["schemas"]["MetadataProfileResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/metadataprofile/languages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/metadataprofile/schema": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MetadataProfileResource"];
                        "text/json": components["schemas"]["MetadataProfileResource"];
                        "text/plain": components["schemas"]["MetadataProfileResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notification": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["NotificationResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceSave?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["NotificationResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["NotificationResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notification/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["NotificationResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: {
                    forceSave?: boolean;
                };
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["NotificationResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["NotificationResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notification/action/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["NotificationResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notification/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["NotificationBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notification/schema": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["NotificationResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notification/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: {
                    forceTest?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["NotificationResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notification/testall": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/parse": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    title?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ParseResource"];
                        "text/json": components["schemas"]["ParseResource"];
                        "text/plain": components["schemas"]["ParseResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pendingauthorimport": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PendingAuthorImportResource"][];
                        "text/json": components["schemas"]["PendingAuthorImportResource"][];
                        "text/plain": components["schemas"]["PendingAuthorImportResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pendingauthorimport/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PendingAuthorImportResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: {
                    delete?: boolean;
                };
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiMessageResource"];
                        "text/json": components["schemas"]["ApiMessageResource"];
                        "text/plain": components["schemas"]["ApiMessageResource"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pendingauthorimport/{id}/retry": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiMessageResource"];
                        "text/json": components["schemas"]["ApiMessageResource"];
                        "text/plain": components["schemas"]["ApiMessageResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pendingauthorimport/author/exists/{providerId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    providerId: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PendingAuthorExistenceResource"];
                        "text/json": components["schemas"]["PendingAuthorExistenceResource"];
                        "text/plain": components["schemas"]["PendingAuthorExistenceResource"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/plain": components["schemas"]["ProviderAmbiguityResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pendingauthorimport/author/queue": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["QueueAuthorRequest"];
                    "application/json": components["schemas"]["QueueAuthorRequest"];
                    "text/json": components["schemas"]["QueueAuthorRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QueueAuthorResponseResource"];
                        "text/json": components["schemas"]["QueueAuthorResponseResource"];
                        "text/plain": components["schemas"]["QueueAuthorResponseResource"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pendingauthorimport/paged": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    page?: number;
                    pageSize?: number;
                    sortDirection?: components["schemas"]["SortDirection"];
                    sortKey?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PendingAuthorImportResourcePagingResource"];
                        "text/json": components["schemas"]["PendingAuthorImportResourcePagingResource"];
                        "text/plain": components["schemas"]["PendingAuthorImportResourcePagingResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pendingauthorimport/profiles/options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PendingImportProfileOptionsResource"];
                        "text/json": components["schemas"]["PendingImportProfileOptionsResource"];
                        "text/plain": components["schemas"]["PendingImportProfileOptionsResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/qualitydefinition": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QualityDefinitionResource"][];
                        "text/json": components["schemas"]["QualityDefinitionResource"][];
                        "text/plain": components["schemas"]["QualityDefinitionResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/qualitydefinition/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QualityDefinitionResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["QualityDefinitionResource"];
                    "application/json": components["schemas"]["QualityDefinitionResource"];
                    "text/json": components["schemas"]["QualityDefinitionResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QualityDefinitionResource"];
                        "text/json": components["schemas"]["QualityDefinitionResource"];
                        "text/plain": components["schemas"]["QualityDefinitionResource"];
                    };
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/qualitydefinition/update": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["QualityDefinitionResource"][];
                    "application/json": components["schemas"]["QualityDefinitionResource"][];
                    "text/json": components["schemas"]["QualityDefinitionResource"][];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/qualityprofile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QualityProfileResource"][];
                        "text/json": components["schemas"]["QualityProfileResource"][];
                        "text/plain": components["schemas"]["QualityProfileResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["QualityProfileResource"];
                    "application/json": components["schemas"]["QualityProfileResource"];
                    "text/json": components["schemas"]["QualityProfileResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QualityProfileResource"];
                        "text/json": components["schemas"]["QualityProfileResource"];
                        "text/plain": components["schemas"]["QualityProfileResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/qualityprofile/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QualityProfileResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["QualityProfileResource"];
                    "application/json": components["schemas"]["QualityProfileResource"];
                    "text/json": components["schemas"]["QualityProfileResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QualityProfileResource"];
                        "text/json": components["schemas"]["QualityProfileResource"];
                        "text/plain": components["schemas"]["QualityProfileResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/qualityprofile/schema": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QualityProfileResource"];
                        "text/json": components["schemas"]["QualityProfileResource"];
                        "text/plain": components["schemas"]["QualityProfileResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/queue": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    includeAuthor?: boolean;
                    includeBook?: boolean;
                    includeUnknownAuthorItems?: boolean;
                    mediaType?: string;
                    page?: number;
                    pageSize?: number;
                    sortDirection?: components["schemas"]["SortDirection"];
                    sortKey?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QueueResourcePagingResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/queue/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: {
                    blocklist?: boolean;
                    changeCategory?: boolean;
                    removeFromClient?: boolean;
                    skipRedownload?: boolean;
                };
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/queue/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: {
                    blocklist?: boolean;
                    changeCategory?: boolean;
                    removeFromClient?: boolean;
                    skipRedownload?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["QueueBulkResource"];
                    "application/json": components["schemas"]["QueueBulkResource"];
                    "text/json": components["schemas"]["QueueBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/queue/cancelconversion/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/queue/details": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    authorId?: number;
                    bookIds?: number[];
                    includeAuthor?: boolean;
                    includeBook?: boolean;
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QueueResource"][];
                        "text/json": components["schemas"]["QueueResource"][];
                        "text/plain": components["schemas"]["QueueResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/queue/grab/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/queue/grab/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["QueueBulkResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/queue/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["QueueStatusResource"];
                        "text/json": components["schemas"]["QueueStatusResource"];
                        "text/plain": components["schemas"]["QueueStatusResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/release": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description GET /api/v1/release with existing=true, authorId and mediaType returns the retained grouped search or null, without querying indexers. Otherwise it returns ReleaseResource[] when bookId, authorId, and searchId are absent; bookId or authorId without searchId returns the flat ReleaseSearchResponse; a UUID searchId with authorId and explicit audiobook/ebook mediaType queues a grouped search and immediately returns an AuthorReleaseSearchResponse acknowledgement. Book results and completion arrive through SignalR; ending the GET does not cancel the search. Other searchId combinations return 400. Per-book AuthorSearchResults SignalR messages use the same grouped envelope. Scoped grabs must echo searchId and searchedBookId alongside bookId, authorId, indexerId and guid. */
        get: {
            parameters: {
                query?: {
                    authorId?: number;
                    bookId?: number;
                    bypassFilters?: boolean;
                    existing?: boolean;
                    mediaType?: string;
                    searchId?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ReleaseResource"][] | components["schemas"]["ReleaseSearchResponse"] | components["schemas"]["AuthorReleaseSearchResponse"];
                    };
                };
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProblemDetails"];
                        "text/json": components["schemas"]["ProblemDetails"];
                        "text/plain": components["schemas"]["ProblemDetails"];
                    };
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProblemDetails"];
                        "text/json": components["schemas"]["ProblemDetails"];
                        "text/plain": components["schemas"]["ProblemDetails"];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ReleaseResource"];
                    "application/json": components["schemas"]["ReleaseResource"];
                    "text/json": components["schemas"]["ReleaseResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ReleaseResource"];
                        "text/json": components["schemas"]["ReleaseResource"];
                        "text/plain": components["schemas"]["ReleaseResource"];
                    };
                };
            };
        };
        /** @description Requests a stop for an active grouped author search identified by its UUID searchId. Queued work is removed atomically (isRemoved=true); otherwise the current book finishes and remaining books are not searched. isStopping confirms a running stop request, not completion. The SignalR stream delivers the terminal result. An inactive searchId returns isStopping=false; malformed or missing IDs return 400. */
        delete: {
            parameters: {
                query?: {
                    searchId?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AuthorReleaseSearchStopResponse"];
                        "text/json": components["schemas"]["AuthorReleaseSearchStopResponse"];
                        "text/plain": components["schemas"]["AuthorReleaseSearchStopResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProblemDetails"];
                        "text/json": components["schemas"]["ProblemDetails"];
                        "text/plain": components["schemas"]["ProblemDetails"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/release/push": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["ReleaseResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ReleaseResource"];
                        "text/json": components["schemas"]["ReleaseResource"];
                        "text/plain": components["schemas"]["ReleaseResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/releaseprofile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ReleaseProfileResource"][];
                        "text/json": components["schemas"]["ReleaseProfileResource"][];
                        "text/plain": components["schemas"]["ReleaseProfileResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ReleaseProfileResource"];
                    "application/json": components["schemas"]["ReleaseProfileResource"];
                    "text/json": components["schemas"]["ReleaseProfileResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ReleaseProfileResource"];
                        "text/json": components["schemas"]["ReleaseProfileResource"];
                        "text/plain": components["schemas"]["ReleaseProfileResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/releaseprofile/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ReleaseProfileResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ReleaseProfileResource"];
                    "application/json": components["schemas"]["ReleaseProfileResource"];
                    "text/json": components["schemas"]["ReleaseProfileResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ReleaseProfileResource"];
                        "text/json": components["schemas"]["ReleaseProfileResource"];
                        "text/plain": components["schemas"]["ReleaseProfileResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/remotepathmapping": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RemotePathMappingResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["RemotePathMappingResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RemotePathMappingResource"];
                        "text/json": components["schemas"]["RemotePathMappingResource"];
                        "text/plain": components["schemas"]["RemotePathMappingResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/remotepathmapping/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RemotePathMappingResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["RemotePathMappingResource"];
                    "application/json": components["schemas"]["RemotePathMappingResource"];
                    "text/json": components["schemas"]["RemotePathMappingResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RemotePathMappingResource"];
                        "text/json": components["schemas"]["RemotePathMappingResource"];
                        "text/plain": components["schemas"]["RemotePathMappingResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/remotepathmapping/suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    downloadClientId?: number;
                    host?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RemotePathMappingSuggestionsResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/remotepathmapping/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["RemotePathMappingTestResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RemotePathMappingTestResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rename": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    authorId?: number;
                    bookId?: number;
                    mediaType?: string;
                    moveToCanonicalAuthorFolder?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RenameBookResource"][];
                        "text/json": components["schemas"]["RenameBookResource"][];
                        "text/plain": components["schemas"]["RenameBookResource"][];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/retag": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    authorId?: number;
                    bookId?: number;
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RetagBookResource"][];
                        "text/json": components["schemas"]["RetagBookResource"][];
                        "text/plain": components["schemas"]["RetagBookResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rootfolder": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RootFolderResource"][];
                        "text/json": components["schemas"]["RootFolderResource"][];
                        "text/plain": components["schemas"]["RootFolderResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["RootFolderResource"];
                    "application/json": components["schemas"]["RootFolderResource"];
                    "text/json": components["schemas"]["RootFolderResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RootFolderResource"];
                        "text/json": components["schemas"]["RootFolderResource"];
                        "text/plain": components["schemas"]["RootFolderResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rootfolder/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RootFolderResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["RootFolderResource"];
                    "application/json": components["schemas"]["RootFolderResource"];
                    "text/json": components["schemas"]["RootFolderResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RootFolderResource"];
                        "text/json": components["schemas"]["RootFolderResource"];
                        "text/plain": components["schemas"]["RootFolderResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rootfolder/{id}/link-author": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["LinkAuthorRequest"];
                    "application/json": components["schemas"]["LinkAuthorRequest"];
                    "text/json": components["schemas"]["LinkAuthorRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AuthorPathUpdateResource"];
                        "text/json": components["schemas"]["AuthorPathUpdateResource"];
                        "text/plain": components["schemas"]["AuthorPathUpdateResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    provider?: string;
                    term?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SearchResource"][];
                        "text/json": components["schemas"]["SearchResource"][];
                        "text/plain": components["schemas"]["SearchResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/series": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    authorId?: number;
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SeriesResource"][];
                        "text/json": components["schemas"]["SeriesResource"][];
                        "text/plain": components["schemas"]["SeriesResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/series/{seriesId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    seriesId: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SeriesResource"];
                        "text/json": components["schemas"]["SeriesResource"];
                        "text/plain": components["schemas"]["SeriesResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/series/{seriesId}/narrators": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    seriesId: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SeriesNarratorAnalysisResource"];
                        "text/json": components["schemas"]["SeriesNarratorAnalysisResource"];
                        "text/plain": components["schemas"]["SeriesNarratorAnalysisResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/series/{seriesId}/narrators/discover": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    seriesId: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SeriesNarratorDiscoveryResource"];
                        "text/json": components["schemas"]["SeriesNarratorDiscoveryResource"];
                        "text/plain": components["schemas"]["SeriesNarratorDiscoveryResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/series/{seriesId}/narrators/inheritance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    seriesId: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SeriesNarratorInheritanceResource"];
                        "text/json": components["schemas"]["SeriesNarratorInheritanceResource"];
                        "text/plain": components["schemas"]["SeriesNarratorInheritanceResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/series/{seriesId}/narrators/preferred": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    seriesId: number;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["SeriesNarratorPreferenceRequest"];
                    "application/json": components["schemas"]["SeriesNarratorPreferenceRequest"];
                    "text/json": components["schemas"]["SeriesNarratorPreferenceRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SeriesNarratorPreferenceResponseResource"];
                        "text/json": components["schemas"]["SeriesNarratorPreferenceResponseResource"];
                        "text/plain": components["schemas"]["SeriesNarratorPreferenceResponseResource"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Internal Server Error */
                500: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/series/{seriesId}/narrators/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    seriesId: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SeriesNarratorSearchResource"];
                        "text/json": components["schemas"]["SeriesNarratorSearchResource"];
                        "text/plain": components["schemas"]["SeriesNarratorSearchResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/series/{seriesId}/variants": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    seriesId: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SeriesResource"][];
                        "text/json": components["schemas"]["SeriesResource"][];
                        "text/plain": components["schemas"]["SeriesResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/series/{seriesId}/variants/{variantId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    seriesId: number;
                    variantId: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiMessageResource"];
                        "text/json": components["schemas"]["ApiMessageResource"];
                        "text/plain": components["schemas"]["ApiMessageResource"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
                /** @description Internal Server Error */
                500: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiErrorResource"];
                        "text/json": components["schemas"]["ApiErrorResource"];
                        "text/plain": components["schemas"]["ApiErrorResource"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/series/add": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["AddSeriesRequest"];
                    "application/json": components["schemas"]["AddSeriesRequest"];
                    "text/json": components["schemas"]["AddSeriesRequest"];
                };
            };
            responses: {
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/json": components["schemas"]["ProviderAmbiguityResource"];
                        "text/plain": components["schemas"]["ProviderAmbiguityResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/series/lookup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    foreignSeriesId?: string;
                    metadataProfileId?: number;
                    primaryWorkCount?: number;
                    provider?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SeriesLookupResource"];
                        "text/json": components["schemas"]["SeriesLookupResource"];
                        "text/plain": components["schemas"]["SeriesLookupResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/settings/proxy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProxyResource"][];
                        "text/json": components["schemas"]["ProxyResource"][];
                        "text/plain": components["schemas"]["ProxyResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ProxyResource"];
                    "application/json": components["schemas"]["ProxyResource"];
                    "text/json": components["schemas"]["ProxyResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProxyResource"];
                        "text/json": components["schemas"]["ProxyResource"];
                        "text/plain": components["schemas"]["ProxyResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/settings/proxy/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProxyResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ProxyResource"];
                    "application/json": components["schemas"]["ProxyResource"];
                    "text/json": components["schemas"]["ProxyResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProxyResource"];
                        "text/json": components["schemas"]["ProxyResource"];
                        "text/plain": components["schemas"]["ProxyResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/settings/proxy/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["ProxyResource"];
                    "application/json": components["schemas"]["ProxyResource"];
                    "text/json": components["schemas"]["ProxyResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/backup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BackupResource"][];
                        "text/json": components["schemas"]["BackupResource"][];
                        "text/plain": components["schemas"]["BackupResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/backup/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/backup/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/backup/restore/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/backup/restore/failed": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/backup/restore/upload": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/backup/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BackupStatus"];
                        "text/json": components["schemas"]["BackupStatus"];
                        "text/plain": components["schemas"]["BackupStatus"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/proxy/debug": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/reset": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SystemResetResource"];
                        "text/json": components["schemas"]["SystemResetResource"];
                        "text/plain": components["schemas"]["SystemResetResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/restart": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SystemRestartResource"];
                        "text/json": components["schemas"]["SystemRestartResource"];
                        "text/plain": components["schemas"]["SystemRestartResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/routes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/routes/duplicate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/settingsbackup/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["SettingsBackupCreateRequest"];
                    "application/json": components["schemas"]["SettingsBackupCreateRequest"];
                    "text/json": components["schemas"]["SettingsBackupCreateRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SettingsBackupResult"];
                        "text/json": components["schemas"]["SettingsBackupResult"];
                        "text/plain": components["schemas"]["SettingsBackupResult"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/settingsbackup/files": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    rootFolder?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SettingsBackupFileInfo"][];
                        "text/json": components["schemas"]["SettingsBackupFileInfo"][];
                        "text/plain": components["schemas"]["SettingsBackupFileInfo"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/settingsbackup/locations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SettingsBackupLocation"][];
                        "text/json": components["schemas"]["SettingsBackupLocation"][];
                        "text/plain": components["schemas"]["SettingsBackupLocation"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/settingsbackup/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["SettingsBackupRestoreRequest"];
                    "application/json": components["schemas"]["SettingsBackupRestoreRequest"];
                    "text/json": components["schemas"]["SettingsBackupRestoreRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SettingsBackupRestoreResult"];
                        "text/json": components["schemas"]["SettingsBackupRestoreResult"];
                        "text/plain": components["schemas"]["SettingsBackupRestoreResult"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/shutdown": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SystemShutdownResource"];
                        "text/json": components["schemas"]["SystemShutdownResource"];
                        "text/plain": components["schemas"]["SystemShutdownResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/statistics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    mediaType?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SystemStatisticsResource"];
                        "text/json": components["schemas"]["SystemStatisticsResource"];
                        "text/plain": components["schemas"]["SystemStatisticsResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SystemResource"];
                        "text/json": components["schemas"]["SystemResource"];
                        "text/plain": components["schemas"]["SystemResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/task": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TaskResource"][];
                        "text/json": components["schemas"]["TaskResource"][];
                        "text/plain": components["schemas"]["TaskResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/system/task/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TaskResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/tag": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TagResource"][];
                        "text/json": components["schemas"]["TagResource"][];
                        "text/plain": components["schemas"]["TagResource"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["TagResource"];
                    "application/json": components["schemas"]["TagResource"];
                    "text/json": components["schemas"]["TagResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TagResource"];
                        "text/json": components["schemas"]["TagResource"];
                        "text/plain": components["schemas"]["TagResource"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/tag/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TagResource"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/*+json": components["schemas"]["TagResource"];
                    "application/json": components["schemas"]["TagResource"];
                    "text/json": components["schemas"]["TagResource"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TagResource"];
                        "text/json": components["schemas"]["TagResource"];
                        "text/plain": components["schemas"]["TagResource"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/tag/detail": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TagDetailsResource"][];
                        "text/json": components["schemas"]["TagDetailsResource"][];
                        "text/plain": components["schemas"]["TagDetailsResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/tag/detail/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TagDetailsResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/update": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["UpdateResource"][];
                        "text/json": components["schemas"]["UpdateResource"][];
                        "text/plain": components["schemas"]["UpdateResource"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/wanted/cutoff": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    includeAuthor?: boolean;
                    mediaType?: string;
                    monitored?: boolean;
                    page?: number;
                    pageSize?: number;
                    sortDirection?: components["schemas"]["SortDirection"];
                    sortKey?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResourcePagingResource"];
                        "text/json": components["schemas"]["BookResourcePagingResource"];
                        "text/plain": components["schemas"]["BookResourcePagingResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/wanted/cutoff/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/wanted/missing": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    includeAuthor?: boolean;
                    mediaType?: string;
                    monitored?: boolean;
                    page?: number;
                    pageSize?: number;
                    sortDirection?: components["schemas"]["SortDirection"];
                    sortKey?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResourcePagingResource"];
                        "text/json": components["schemas"]["BookResourcePagingResource"];
                        "text/plain": components["schemas"]["BookResourcePagingResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/wanted/missing/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BookResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/oidc": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    returnUrl?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/plex": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    returnUrl?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/plex/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    state?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/content/{path}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    path: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/feed/v1/calendar/chaptarr.ics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    futureDays?: number;
                    pastDays?: number;
                    tagList?: string;
                    tags?: string;
                    unmonitored?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/feed/v1/calendar/readarr.ics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    futureDays?: number;
                    pastDays?: number;
                    tagList?: string;
                    tags?: string;
                    unmonitored?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: {
                    returnUrl?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "multipart/form-data": {
                        password?: string;
                        rememberMe?: string;
                        username?: string;
                    };
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/ping": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PingResource"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PingResource"];
                    };
                };
            };
        };
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        AddAuthorOptions: {
            readonly audiobookAwaitingMetadata?: boolean;
            audiobookMonitor?: components["schemas"]["MonitorTypes"] | null;
            readonly audiobookSetupPending?: boolean;
            /** Format: int32 */
            readonly audiobookSetupPendingImportId?: number | null;
            readonly audiobookSetupSearchForMissingBooks?: boolean;
            readonly awaitingMetadata?: boolean;
            booksToMonitor?: string[] | null;
            readonly ebookAwaitingMetadata?: boolean;
            ebookMonitor?: components["schemas"]["MonitorTypes"] | null;
            readonly ebookSetupPending?: boolean;
            /** Format: int32 */
            readonly ebookSetupPendingImportId?: number | null;
            readonly ebookSetupSearchForMissingBooks?: boolean;
            readonly independentSearchForMissingBooks?: boolean;
            /** Format: int32 */
            readonly initialFormatSyncFailureCount?: number;
            /** Format: date-time */
            readonly initialFormatSyncNotBefore?: string | null;
            mediaType?: components["schemas"]["BookMediaType"] | null;
            readonly metadataUnavailable?: boolean;
            monitor?: components["schemas"]["MonitorTypes"] | null;
            monitored?: boolean;
            searchForMissingBooks?: boolean;
        };
        AddBookOptions: {
            addType?: components["schemas"]["BookAddType"];
            monitorBook?: boolean | null;
            searchForNewBook?: boolean;
        };
        AddSeriesRequest: {
            /** Format: int32 */
            audiobookMetadataProfileId?: number | null;
            audiobookMonitored?: boolean | null;
            audiobookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            audiobookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            audiobookQualityProfileId?: number | null;
            audiobookRootFolderPath?: string | null;
            /** Format: int32 */
            ebookMetadataProfileId?: number | null;
            ebookMonitored?: boolean | null;
            ebookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            ebookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            ebookQualityProfileId?: number | null;
            ebookRootFolderPath?: string | null;
            foreignSeriesId?: string | null;
            monitor?: string | null;
            rootFolderPath?: string | null;
            selectedBooks?: components["schemas"]["SelectedSeriesBook"][] | null;
            selectedMediaType?: string | null;
            tags?: number[] | null;
        };
        AddWantedEditionRequest: {
            /** Format: int32 */
            editionId?: number;
            searchForNewBook?: boolean;
        };
        /** @enum {string} */
        AllowFingerprinting: "never" | "newFiles" | "allFiles";
        ApiErrorResource: {
            error?: string | null;
            message?: string | null;
        };
        ApiInfoResource: {
            current?: string | null;
            deprecated?: string[] | null;
        };
        ApiMessageResource: {
            message?: string | null;
        };
        ApiSuccessResource: {
            message?: string | null;
            success?: boolean;
        };
        /** @enum {string} */
        ApplyTags: "add" | "remove" | "replace";
        AudioBookShelfLibraryMapping: {
            libraryFolderId?: string | null;
            libraryFolderPath?: string | null;
            libraryId?: string | null;
            mediaType?: string | null;
            /** Format: int32 */
            rootFolderId?: number;
        };
        /** @enum {string} */
        AuthenticationRequiredType: "enabled" | "disabledForLocalAddresses";
        /** @enum {string} */
        AuthenticationType: "none" | "basic" | "forms" | "external" | "oidc" | "plex";
        AuthorDeletionFile: {
            path?: string | null;
            reason?: string | null;
        };
        AuthorDeletionFolder: {
            /** Format: int32 */
            bookFileCount?: number;
            deleteContents?: boolean;
            otherFiles?: string[] | null;
            path?: string | null;
            reason?: string | null;
            /** Format: int64 */
            size?: number;
        };
        AuthorDeletionOtherAuthor: {
            /** Format: int32 */
            authorId?: number;
            /** Format: int32 */
            fileCount?: number;
            name?: string | null;
        };
        AuthorDeletionPreview: {
            files?: components["schemas"]["AuthorDeletionFile"][] | null;
            folders?: components["schemas"]["AuthorDeletionFolder"][] | null;
            otherAuthors?: components["schemas"]["AuthorDeletionOtherAuthor"][] | null;
            recycleBin?: string | null;
            warnings?: string[] | null;
        };
        AuthorEditorResource: {
            addImportListExclusion?: boolean;
            applyTags?: components["schemas"]["ApplyTags"];
            applyToBothFormats?: boolean;
            /** Format: int32 */
            audiobookMetadataProfileId?: number | null;
            audiobookMonitored?: boolean | null;
            audiobookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            audiobookQualityProfileId?: number | null;
            audiobookRootFolderPath?: string | null;
            authorIds?: number[] | null;
            deleteFiles?: boolean;
            deleteOtherAuthorsFiles?: boolean;
            /** Format: int32 */
            ebookMetadataProfileId?: number | null;
            ebookMonitored?: boolean | null;
            ebookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            ebookQualityProfileId?: number | null;
            ebookRootFolderPath?: string | null;
            mediaType?: string | null;
            /** Format: int32 */
            metadataProfileId?: number | null;
            moveFiles?: boolean;
            syncMonitoredAcrossFormats?: boolean | null;
            tags?: number[] | null;
        };
        AuthorImportResource: {
            /** Format: int32 */
            audiobookMetadataProfileId?: number | null;
            audiobookMonitored?: boolean | null;
            audiobookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            audiobookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            audiobookQualityProfileId?: number | null;
            audiobookRootFolderPath?: string | null;
            audiobookTags?: number[] | null;
            authorName?: string | null;
            /** Format: int32 */
            ebookMetadataProfileId?: number | null;
            ebookMonitored?: boolean | null;
            ebookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            ebookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            ebookQualityProfileId?: number | null;
            ebookRootFolderPath?: string | null;
            ebookTags?: number[] | null;
            foreignAuthorId?: string | null;
            /** Format: int32 */
            id?: number;
            manualFlag?: boolean;
            mediaType?: string | null;
            /** Format: int32 */
            metadataProfileId?: number;
            monitor?: string | null;
            monitorExisting?: string | null;
            monitorFuture?: boolean | null;
            /** Format: int32 */
            qualityProfileId?: number;
            rootFolder?: string | null;
            searchForMissingBooks?: boolean | null;
            syncMonitoredAcrossFormats?: boolean | null;
            tags?: number[] | null;
        };
        AuthorPathUpdateResource: {
            /** Format: int32 */
            authorId?: number;
            /** Format: int32 */
            fileCount?: number;
            hasExistingFiles?: boolean;
            /** Format: int32 */
            id?: number;
            newPath?: string | null;
            oldPath?: string | null;
        };
        AuthorReleaseSearchResponse: {
            /** Format: int32 */
            authorId?: number;
            bookResults?: components["schemas"]["BookReleaseSearchResult"][] | null;
            /** Format: int32 */
            commandId?: number | null;
            /** Format: date-time */
            expiresAt?: string | null;
            /** Format: date-time */
            finishedAt?: string | null;
            isCancelled?: boolean;
            isComplete?: boolean;
            isFailed?: boolean;
            mediaType?: string | null;
            searchId?: string | null;
            /** Format: date-time */
            startedAt?: string | null;
        };
        AuthorReleaseSearchStopResponse: {
            isRemoved?: boolean;
            isStopping?: boolean;
        };
        AuthorResource: {
            /** Format: date-time */
            added?: string;
            addOptions?: components["schemas"]["AddAuthorOptions"] | null;
            audiobookFolder?: string | null;
            /** Format: int32 */
            audiobookMetadataProfileId?: number | null;
            audiobookMonitored?: boolean | null;
            /** Format: int32 */
            audiobookMonitorExisting?: number | null;
            audiobookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            audiobookMonitorFuture?: boolean | null;
            audiobookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            audiobookQualityProfileId?: number | null;
            audiobookRootFolderPath?: string | null;
            audiobookStatistics?: components["schemas"]["AuthorStatisticsResource"] | null;
            audiobookTags?: number[] | null;
            authorName?: string | null;
            authorNameLastFirst?: string | null;
            /** Format: date-time */
            born?: string | null;
            cleanName?: string | null;
            /** Format: date-time */
            died?: string | null;
            disambiguation?: string | null;
            ebookFolder?: string | null;
            /** Format: int32 */
            ebookMetadataProfileId?: number | null;
            ebookMonitored?: boolean | null;
            /** Format: int32 */
            ebookMonitorExisting?: number | null;
            ebookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            ebookMonitorFuture?: boolean | null;
            ebookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            ebookQualityProfileId?: number | null;
            ebookRootFolderPath?: string | null;
            ebookStatistics?: components["schemas"]["AuthorStatisticsResource"] | null;
            ebookTags?: number[] | null;
            readonly ended?: boolean;
            folder?: string | null;
            foreignAuthorId?: string | null;
            genres?: string[] | null;
            hydrationWarning?: string | null;
            /** Format: int32 */
            id?: number;
            images?: components["schemas"]["MediaCover"][] | null;
            readonly initialScanPaths?: string[] | null;
            lastBook?: components["schemas"]["BookResource"] | null;
            lastSelectedMediaType?: string | null;
            links?: components["schemas"]["Links"][] | null;
            /** Format: int32 */
            metadataProfileId?: number | null;
            monitored?: boolean;
            monitorNewItems?: string | null;
            nextBook?: components["schemas"]["BookResource"] | null;
            overview?: string | null;
            path?: string | null;
            /** @description Author spellings supplied by the metadata server; submitted values are ignored. */
            readonly pseudonyms?: string[] | null;
            /** Format: int32 */
            qualityProfileId?: number | null;
            ratings?: components["schemas"]["Ratings"] | null;
            remotePoster?: string | null;
            rootFolderPath?: string | null;
            selectedPosterHash?: string | null;
            sortName?: string | null;
            sortNameLastFirst?: string | null;
            statistics?: components["schemas"]["AuthorStatisticsResource"] | null;
            status?: components["schemas"]["AuthorStatusType"];
            syncMonitoredAcrossFormats?: boolean | null;
            tags?: number[] | null;
            titleSlug?: string | null;
        };
        AuthorStatisticsResource: {
            /** Format: int32 */
            availableBookCount?: number;
            /** Format: int32 */
            bookCount?: number;
            /** Format: int32 */
            bookFileCount?: number;
            /** Format: double */
            readonly percentOfBooks?: number;
            /** Format: int64 */
            sizeOnDisk?: number;
            /** Format: int32 */
            totalBookCount?: number;
        };
        /** @enum {string} */
        AuthorStatusType: "continuing" | "ended";
        AuthorTitleInfo: {
            title?: string | null;
            titleWithoutYear?: string | null;
            /** Format: int32 */
            year?: number;
        };
        BackupResource: {
            /** Format: int32 */
            id?: number;
            includedComponents?: string[] | null;
            name?: string | null;
            omittedComponents?: string[] | null;
            path?: string | null;
            /** Format: int64 */
            size?: number;
            /** Format: date-time */
            time?: string;
            type?: components["schemas"]["BackupType"];
        };
        BackupStatus: {
            canCancelRestore?: boolean;
            databaseBackupUnavailableReason?: string | null;
            pendingRestore?: boolean;
            restoreFailed?: boolean;
            scheduleDisabled?: boolean;
        };
        /** @enum {string} */
        BackupType: "scheduled" | "manual" | "update";
        BlocklistBulkResource: {
            ids?: number[] | null;
        };
        BlocklistResource: {
            author?: components["schemas"]["AuthorResource"] | null;
            /** Format: int32 */
            authorId?: number | null;
            authorProviderIds?: string[] | null;
            bookIds?: number[] | null;
            bookProviderIds?: string[] | null;
            customFormats?: components["schemas"]["CustomFormatResource"][] | null;
            /** Format: date-time */
            date?: string;
            /** Format: int32 */
            id?: number;
            indexer?: string | null;
            message?: string | null;
            protocol?: components["schemas"]["DownloadProtocol"];
            quality?: components["schemas"]["QualityModel"] | null;
            sourceTitle?: string | null;
        };
        BlocklistResourcePagingResource: {
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            pageSize?: number;
            records?: components["schemas"]["BlocklistResource"][] | null;
            sortDirection?: components["schemas"]["SortDirection"];
            sortKey?: string | null;
            /** Format: int32 */
            totalRecords?: number;
        };
        /** @enum {string} */
        BookAddType: "automatic" | "manual";
        BookBucketResource: {
            buckets?: {
                [key: string]: number;
            } | null;
            cumulativeIndexes?: {
                [key: string]: number;
            } | null;
            footerStatistics?: components["schemas"]["BookFooterStatistics"] | null;
            /** Format: int32 */
            totalCount?: number;
        };
        BookCoverCleanupResource: {
            /** Format: int32 */
            bookCount?: number;
            /** Format: int64 */
            bytes?: number;
        };
        BookEditorResource: {
            addImportListExclusion?: boolean | null;
            bookIds?: number[] | null;
            deleteFiles?: boolean | null;
            mediaType?: string | null;
            monitored?: boolean | null;
        };
        BookFileDeletePreviewRequest: {
            bookFileIds?: number[] | null;
            bookIds?: number[] | null;
        };
        BookFileDeletePreviewResource: {
            files?: components["schemas"]["ManualImportReplacementFile"][] | null;
            hasCalibreFiles?: boolean;
        };
        BookFileListResource: {
            audioProductionOverride?: boolean | null;
            bookFileIds?: number[] | null;
            quality?: components["schemas"]["QualityModel"] | null;
        };
        BookFileResource: {
            audioProductionOverride?: boolean | null;
            /** Format: int32 */
            authorId?: number;
            /** Format: int32 */
            bookId?: number;
            /** Format: date-time */
            dateAdded?: string;
            /** Format: int32 */
            id?: number;
            importUnitKey?: string | null;
            importUnitRoot?: string | null;
            /** Format: int32 */
            indexerFlags?: number | null;
            isGraphicAudio?: boolean;
            matchProvenance?: components["schemas"]["MatchProvenance"] | null;
            mediaInfo?: components["schemas"]["MediaInfoResource"] | null;
            mediaType?: string | null;
            narrator?: string | null;
            path?: string | null;
            quality?: components["schemas"]["QualityModel"] | null;
            qualityCutoffNotMet?: boolean;
            /** Format: int32 */
            qualityWeight?: number;
            /** Format: int64 */
            size?: number;
            tags?: {
                [key: string]: string[] | null;
            } | null;
        };
        BookFooterStatistics: {
            /** Format: int32 */
            authorCount?: number;
            /** Format: int32 */
            fileCount?: number;
            /** Format: int32 */
            monitoredBooks?: number;
            /** Format: int32 */
            totalBooks?: number;
            /** Format: int64 */
            totalFileSize?: number;
        };
        BookImportAuthorMonitoring: {
            audiobookMonitored?: boolean | null;
            audiobookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            audiobookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            ebookMonitored?: boolean | null;
            ebookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            ebookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            monitor?: string | null;
            monitorExisting?: string | null;
            monitorFuture?: boolean | null;
            searchForMissing?: boolean;
        };
        BookImportResource: {
            authorMonitoring?: components["schemas"]["BookImportAuthorMonitoring"] | null;
            authorName?: string | null;
            foreignAuthorId?: string | null;
            foreignBookId?: string | null;
            foreignEditionId?: string | null;
            /** Format: int32 */
            id?: number;
            mediaType?: string | null;
            /** Format: int32 */
            metadataProfileId?: number;
            /** Format: int32 */
            qualityProfileId?: number;
            rootFolder?: string | null;
        };
        BookLocalInstanceResource: {
            disambiguation?: string | null;
            hasFiles?: boolean;
            /** Format: int32 */
            id?: number;
            mediaType?: string | null;
            monitored?: boolean;
            narrator?: string | null;
            title?: string | null;
            titleSlug?: string | null;
        };
        /** @enum {string} */
        BookMatchingStrictness: "aggressive" | "balanced" | "strict";
        /** @enum {string} */
        BookMediaType: "audiobook" | "ebook";
        BookNarratorInheritanceInfo: {
            /** Format: int32 */
            bookId?: number;
            bookTitle?: string | null;
            canInheritFromSeries?: boolean;
            currentNarrator?: string | null;
        };
        BookReleaseSearchResult: {
            /** Format: int32 */
            bookId?: number;
            hiddenReleases?: components["schemas"]["ReleaseResource"][] | null;
            /** Format: int32 */
            indexersFailed?: number;
            /** Format: int32 */
            indexersQueried?: number;
            mediaType?: string | null;
            releases?: components["schemas"]["ReleaseResource"][] | null;
            status?: string | null;
            title?: string | null;
        };
        BookResource: {
            /** Format: date-time */
            added?: string;
            addOptions?: components["schemas"]["AddBookOptions"] | null;
            anyEditionOk?: boolean;
            asin?: string | null;
            audibleASIN?: string | null;
            audiobookMonitored?: boolean | null;
            author?: components["schemas"]["AuthorResource"] | null;
            /** Format: int32 */
            authorId?: number;
            authorTitle?: string | null;
            readonly availableNarratorCredits?: components["schemas"]["NarratorResource"][] | null;
            availableNarrators?: string[] | null;
            baseBookId?: string | null;
            bookFiles?: components["schemas"]["BookFileResource"][] | null;
            disambiguation?: string | null;
            /** Format: date-span */
            duration?: string | null;
            /**
             * Format: double
             * @description Provider metadata; changes submitted to PUT are ignored.
             */
            readonly durationMinutes?: number | null;
            ebookMonitored?: boolean | null;
            editions?: components["schemas"]["EditionResource"][] | null;
            /** @description An existing copy of this provider edition (on any audiobook row of the same work) was returned unchanged; nothing was changed or searched. */
            readonly existingCopy?: boolean | null;
            fileSizeOnDisk?: string | null;
            foreignBookId?: string | null;
            foreignEditionId?: string | null;
            formats?: string[] | null;
            genres?: string[] | null;
            goodreadsBookId?: string | null;
            goodreadsWorkId?: string | null;
            googleBooksId?: string | null;
            grabbed?: boolean;
            hardcoverBookId?: string | null;
            hasFiles?: boolean;
            /** Format: int32 */
            id?: number;
            images?: components["schemas"]["MediaCover"][] | null;
            instanceCombinedId?: string | null;
            isOmnibus?: boolean;
            links?: components["schemas"]["Links"][] | null;
            localAudiobookBooks?: components["schemas"]["BookLocalInstanceResource"][] | null;
            localBookId?: string | null;
            localEbookBooks?: components["schemas"]["BookLocalInstanceResource"][] | null;
            mediaType?: string | null;
            monitored?: boolean;
            narrator?: string | null;
            narratorNames?: string[] | null;
            readonly narrators?: components["schemas"]["NarratorResource"][] | null;
            openLibraryWorkId?: string | null;
            overview?: string | null;
            /** Format: int32 */
            pageCount?: number;
            /** @description Provider metadata; changes submitted to PUT are ignored. */
            readonly ratings?: components["schemas"]["Ratings"] | null;
            /**
             * Format: date-time
             * @description Provider metadata; changes submitted to PUT are ignored.
             */
            readonly releaseDate?: string | null;
            remoteCover?: string | null;
            /** @description Ordered labels for all same-media Goodreads series memberships; submitted changes are ignored. */
            readonly seriesLabels?: string[] | null;
            seriesTitle?: string | null;
            statistics?: components["schemas"]["BookStatisticsResource"] | null;
            title?: string | null;
            titleSlug?: string | null;
        };
        BookResourcePagingResource: {
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            pageSize?: number;
            records?: components["schemas"]["BookResource"][] | null;
            sortDirection?: components["schemas"]["SortDirection"];
            sortKey?: string | null;
            /** Format: int32 */
            totalRecords?: number;
        };
        BookshelfAuthorResource: {
            books?: components["schemas"]["BookResource"][] | null;
            /** Format: int32 */
            id?: number;
            monitored?: boolean | null;
        };
        BookshelfMonitoringOptionsResource: {
            booksToMonitor?: string[] | null;
            mediaType?: components["schemas"]["BookMediaType"] | null;
            monitor?: components["schemas"]["MonitorTypes"] | null;
        };
        BookshelfResource: {
            authors?: components["schemas"]["BookshelfAuthorResource"][] | null;
            monitoringOptions?: components["schemas"]["BookshelfMonitoringOptionsResource"] | null;
            monitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
        };
        BookSiblingDeleteInfoResource: {
            /** Format: int32 */
            audiobookCount?: number;
            bookIds?: number[] | null;
            currentBook?: components["schemas"]["BookSiblingDetailResource"] | null;
            /** Format: int32 */
            ebookCount?: number;
            siblingMediaType?: string | null;
            siblings?: components["schemas"]["BookSiblingDetailResource"][] | null;
            statistics?: components["schemas"]["BookSiblingStatisticsResource"] | null;
        };
        BookSiblingDetailResource: {
            /** Format: int32 */
            bookId?: number;
            files?: components["schemas"]["BookSiblingFileResource"][] | null;
            mediaType?: string | null;
            title?: string | null;
        };
        BookSiblingFileResource: {
            path?: string | null;
            /** Format: int64 */
            size?: number;
        };
        BookSiblingStatisticsResource: {
            /** Format: int32 */
            bookFileCount?: number;
            /** Format: int64 */
            sizeOnDisk?: number;
        };
        BooksMonitoredResource: {
            bookIds?: number[] | null;
            monitored?: boolean;
        };
        BookStatisticsResource: {
            /** Format: int32 */
            availableBookCount?: number;
            /** Format: int32 */
            bookCount?: number;
            /** Format: int32 */
            bookFileCount?: number;
            /** Format: double */
            readonly percentOfBooks?: number;
            /** Format: int64 */
            sizeOnDisk?: number;
            /** Format: int32 */
            totalBookCount?: number;
        };
        /** @enum {string} */
        CertificateValidationType: "enabled" | "disabledForLocalAddresses" | "disabled";
        Command: {
            clientUserAgent?: string | null;
            readonly completionMessage?: string | null;
            readonly diskAccessGroup?: string | null;
            readonly isExclusive?: boolean;
            readonly isLongRunning?: boolean;
            readonly isTypeExclusive?: boolean;
            /** Format: date-time */
            lastExecutionTime?: string | null;
            /** Format: date-time */
            lastStartTime?: string | null;
            readonly name?: string | null;
            readonly requiresDiskAccess?: boolean;
            sendUpdatesToClient?: boolean;
            readonly supportsCancellation?: boolean;
            suppressMessages?: boolean;
            trigger?: components["schemas"]["CommandTrigger"];
            readonly updateScheduledTask?: boolean;
        };
        /** @enum {string} */
        CommandPriority: "normal" | "high" | "low";
        CommandResource: {
            body?: components["schemas"]["Command"] | null;
            clientUserAgent?: string | null;
            commandName?: string | null;
            /** Format: date-span */
            duration?: string | null;
            /** Format: date-time */
            ended?: string | null;
            exception?: string | null;
            /** Format: int32 */
            id?: number;
            /** Format: date-time */
            lastExecutionTime?: string | null;
            message?: string | null;
            name?: string | null;
            priority?: components["schemas"]["CommandPriority"];
            /** Format: date-time */
            queued?: string;
            result?: components["schemas"]["CommandResult"];
            sendUpdatesToClient?: boolean;
            /** Format: date-time */
            started?: string | null;
            /** Format: date-time */
            stateChangeTime?: string | null;
            status?: components["schemas"]["CommandStatus"];
            trigger?: components["schemas"]["CommandTrigger"];
            updateScheduledTask?: boolean;
        };
        /** @enum {string} */
        CommandResult: "unknown" | "successful" | "unsuccessful";
        /** @enum {string} */
        CommandStatus: "queued" | "started" | "completed" | "failed" | "aborted" | "cancelled" | "orphaned" | "paused";
        /** @enum {string} */
        CommandTrigger: "unspecified" | "manual" | "scheduled";
        CompileRequest: {
            ast?: components["schemas"]["PatternAst"] | null;
        };
        ConversionConfigResource: {
            audiobookConversionAudioChannels?: string | null;
            /** Format: int32 */
            audiobookConversionConcurrentConversions?: number;
            /** Format: int32 */
            audiobookConversionMaxBitrate?: number;
            /** Format: int32 */
            audiobookConversionMaxCpuThreads?: number;
            audiobookConversionNoUpscale?: boolean;
            audiobookConversionTagMode?: string | null;
            ebookConversionEnabled?: boolean;
            ebookConversionTargetFormat?: string | null;
            /** Format: int32 */
            id?: number;
        };
        /** @enum {string} */
        CoverDownloadScope: "allBooks" | "libraryBooks";
        CustomFilterResource: {
            filters?: {
                [key: string]: unknown;
            }[] | null;
            /** Format: int32 */
            id?: number;
            label?: string | null;
            type?: string | null;
        };
        /** @enum {string} */
        CustomFormatMediaType: "both" | "audiobook" | "ebook";
        CustomFormatResource: {
            appliesTo?: components["schemas"]["CustomFormatMediaType"];
            builtInKey?: string | null;
            /** Format: int32 */
            id?: number;
            includeCustomFormatWhenRenaming?: boolean | null;
            name?: string | null;
            specifications?: components["schemas"]["CustomFormatSpecificationSchema"][] | null;
        };
        CustomFormatSpecificationSchema: {
            fields?: components["schemas"]["Field"][] | null;
            /** Format: int32 */
            id?: number;
            implementation?: string | null;
            implementationName?: string | null;
            infoLink?: string | null;
            name?: string | null;
            negate?: boolean;
            presets?: components["schemas"]["CustomFormatSpecificationSchema"][] | null;
            required?: boolean;
        };
        /** @enum {string} */
        DatabaseType: "sqLite" | "postgreSQL";
        DecompileRequest: {
            pattern?: string | null;
        };
        DelayProfileResource: {
            bypassIfAboveCustomFormatScore?: boolean;
            bypassIfHighestQuality?: boolean;
            enableTorrent?: boolean;
            enableUsenet?: boolean;
            /** Format: int32 */
            id?: number;
            /** Format: int32 */
            minimumCustomFormatScore?: number;
            /** Format: int32 */
            order?: number;
            preferredProtocol?: components["schemas"]["DownloadProtocol"];
            tags?: number[] | null;
            /** Format: int32 */
            torrentDelay?: number;
            /** Format: int32 */
            usenetDelay?: number;
        };
        DevelopmentConfigResource: {
            consoleLogLevel?: string | null;
            filterSentryEvents?: boolean;
            /** Format: int32 */
            id?: number;
            /** Format: int32 */
            logRotate?: number;
            logSql?: boolean;
            metadataServerUrl?: string | null;
        };
        DiskSpaceResource: {
            /** Format: int64 */
            freeSpace?: number;
            /** Format: int32 */
            id?: number;
            label?: string | null;
            path?: string | null;
            /** Format: int64 */
            totalSpace?: number;
        };
        DownloadClientBulkResource: {
            applyTags?: components["schemas"]["ApplyTags"];
            enable?: boolean | null;
            ids?: number[] | null;
            /** Format: int32 */
            priority?: number | null;
            removeCompletedDownloads?: boolean | null;
            removeFailedDownloads?: boolean | null;
            tags?: number[] | null;
        };
        DownloadClientConfigResource: {
            autoRedownloadFailed?: boolean;
            autoRedownloadFailedFromInteractiveSearch?: boolean;
            downloadClientWorkingFolders?: string | null;
            enableCompletedDownloadHandling?: boolean;
            /** Format: int32 */
            id?: number;
        };
        DownloadClientResource: {
            audiobookTags?: number[] | null;
            configContract?: string | null;
            copyUnmanagedDownloads?: boolean;
            readonly definitionName?: string | null;
            ebookTags?: number[] | null;
            enable?: boolean;
            fields?: components["schemas"]["Field"][] | null;
            /** Format: int32 */
            id?: number;
            implementation?: string | null;
            implementationName?: string | null;
            infoLink?: string | null;
            message?: components["schemas"]["ProviderMessage"] | null;
            name?: string | null;
            presets?: components["schemas"]["DownloadClientResource"][] | null;
            /** Format: int32 */
            priority?: number;
            protocol?: components["schemas"]["DownloadProtocol"];
            removeCompletedDownloads?: boolean;
            removeFailedDownloads?: boolean;
            tags?: number[] | null;
        };
        /** @enum {string} */
        DownloadProtocol: "unknown" | "usenet" | "torrent";
        EditionChapterResource: {
            /** Format: int32 */
            lengthMs?: number;
            /** Format: int32 */
            startOffsetMs?: number;
            /** Format: int32 */
            startOffsetSec?: number;
            title?: string | null;
        };
        EditionResource: {
            asin?: string | null;
            asins?: string[] | null;
            audibleASIN?: string | null;
            /** Format: int32 */
            bookFileCount?: number;
            /** Format: int32 */
            bookId?: number;
            /** Format: int32 */
            chapterCount?: number | null;
            chapters?: components["schemas"]["EditionChapterResource"][] | null;
            disambiguation?: string | null;
            /** Format: int32 */
            durationSeconds?: number | null;
            editionFormat?: string | null;
            editionInfo?: string | null;
            /** Format: int32 */
            readonly existingCopyId?: number | null;
            readonly existingCopyMonitored?: boolean | null;
            foreignEditionId?: string | null;
            format?: string | null;
            /** Format: int64 */
            goodreadsEditionId?: number | null;
            googleBooksEditionId?: string | null;
            hardcoverEditionId?: string | null;
            hasChapters?: boolean;
            /** Format: int32 */
            id?: number;
            images?: components["schemas"]["MediaCover"][] | null;
            isbn10?: string | null;
            isbn13?: string | null;
            isEbook?: boolean;
            language?: string | null;
            links?: components["schemas"]["Links"][] | null;
            manualAdd?: boolean;
            monitored?: boolean;
            narrator?: string | null;
            narratorNames?: string[] | null;
            readonly narrators?: components["schemas"]["NarratorResource"][] | null;
            openLibraryEditionId?: string | null;
            overview?: string | null;
            /** Format: int32 */
            pageCount?: number;
            publisher?: string | null;
            ratings?: components["schemas"]["Ratings"] | null;
            /** Format: int32 */
            readingFormatId?: number | null;
            /** Format: date-time */
            releaseDate?: string | null;
            remoteCover?: string | null;
            /** Format: int32 */
            reviewCount?: number | null;
            subtitle?: string | null;
            title?: string | null;
            titleSlug?: string | null;
        };
        /** @enum {string} */
        EntityHistoryEventType: "unknown" | "grabbed" | "bookFileImported" | "downloadFailed" | "bookFileDeleted" | "bookFileRenamed" | "bookImportIncomplete" | "downloadImported" | "bookFileRetagged" | "downloadIgnored" | "bookFileConverted" | "bookFileConversionFailed" | "authorsMerged" | "authorSplit";
        Field: {
            advanced?: boolean;
            helpLink?: string | null;
            helpText?: string | null;
            helpTextWarning?: string | null;
            hidden?: string | null;
            isFloat?: boolean;
            label?: string | null;
            name?: string | null;
            /** Format: int32 */
            order?: number;
            placeholder?: string | null;
            privacy?: string | null;
            section?: string | null;
            selectOptions?: components["schemas"]["SelectOption"][] | null;
            selectOptionsProviderAction?: string | null;
            type?: string | null;
            unit?: string | null;
            value?: unknown;
        };
        /** @enum {string} */
        FileDateType: "none" | "bookReleaseDate";
        FilterSummary: {
            bypassMode?: boolean;
            /** Format: int32 */
            displayedCount?: number;
            filterBreakdown?: {
                [key: string]: number;
            } | null;
            filteredCategories?: string[] | null;
            /** Format: int32 */
            filteredCount?: number;
            filterWarnings?: string[] | null;
            /** Format: int32 */
            hardFilteredCount?: number;
            hasHardFilters?: boolean;
            hasSoftFilters?: boolean;
            /** Format: int32 */
            softFilteredCount?: number;
            summaryText?: string | null;
            /** Format: int32 */
            totalResults?: number;
        };
        HardcoverConfigResource: {
            avatarUrl?: string | null;
            enabled?: boolean;
            hasToken?: boolean;
            username?: string | null;
        };
        HardcoverTokenRequest: {
            token?: string | null;
        };
        /** @enum {string} */
        HealthCheckResult: "ok" | "notice" | "warning" | "error";
        HealthResource: {
            /** Format: int32 */
            id?: number;
            message?: string | null;
            source?: string | null;
            type?: components["schemas"]["HealthCheckResult"];
            wikiUrl?: string | null;
        };
        HistoryResource: {
            author?: components["schemas"]["AuthorResource"] | null;
            /** Format: int32 */
            authorId?: number;
            book?: components["schemas"]["BookResource"] | null;
            /** Format: int32 */
            bookId?: number;
            customFormats?: components["schemas"]["CustomFormatResource"][] | null;
            /** Format: int32 */
            customFormatScore?: number;
            data?: {
                [key: string]: string | null;
            } | null;
            /** Format: date-time */
            date?: string;
            downloadId?: string | null;
            eventType?: components["schemas"]["EntityHistoryEventType"];
            /** Format: int32 */
            id?: number;
            quality?: components["schemas"]["QualityModel"] | null;
            qualityCutoffNotMet?: boolean;
            sourceTitle?: string | null;
        };
        HistoryResourcePagingResource: {
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            pageSize?: number;
            records?: components["schemas"]["HistoryResource"][] | null;
            sortDirection?: components["schemas"]["SortDirection"];
            sortKey?: string | null;
            /** Format: int32 */
            totalRecords?: number;
        };
        HostConfigResource: {
            allowedHosts?: string | null;
            apiKey?: string | null;
            applicationUrl?: string | null;
            authenticationMethod?: components["schemas"]["AuthenticationType"];
            authenticationRequired?: components["schemas"]["AuthenticationRequiredType"];
            backupFolder?: string | null;
            backupIncludeLogsAndCache?: boolean;
            /** Format: int32 */
            backupInterval?: number;
            /** Format: int32 */
            backupRetention?: number;
            bindAddress?: string | null;
            branch?: string | null;
            certificateValidation?: components["schemas"]["CertificateValidationType"];
            consoleLogLevel?: string | null;
            enableSsl?: boolean;
            /** Format: int32 */
            globalProxyId?: number | null;
            /** Format: int32 */
            id?: number;
            instanceName?: string | null;
            launchBrowser?: boolean;
            logLevel?: string | null;
            oidcAllowAnyVerifiedUser?: boolean;
            oidcAllowedEmailDomains?: string | null;
            oidcAllowedEmails?: string | null;
            oidcAuthority?: string | null;
            oidcClientId?: string | null;
            oidcClientSecret?: string | null;
            oidcRequireEmailVerified?: boolean;
            oidcScopes?: string | null;
            password?: string | null;
            passwordConfirmation?: string | null;
            /** Format: int32 */
            port?: number;
            proxyBypassFilter?: string | null;
            proxyBypassLocalAddresses?: boolean;
            proxyHostname?: string | null;
            proxyMode?: components["schemas"]["ProxyMode"];
            proxyName?: string | null;
            proxyPassword?: string | null;
            /** Format: int32 */
            proxyPort?: number;
            proxyType?: components["schemas"]["ProxyType"];
            proxyUsername?: string | null;
            sslCertPassword?: string | null;
            sslCertPath?: string | null;
            /** Format: int32 */
            sslPort?: number;
            trustCgnatIpAddresses?: boolean;
            updateAutomatically?: boolean;
            updateMechanism?: components["schemas"]["UpdateMechanism"];
            updateScriptPath?: string | null;
            urlBase?: string | null;
            username?: string | null;
        };
        IgnoredDownloadBulkResource: {
            ids?: number[] | null;
        };
        IgnoredDownloadResource: {
            /** Format: int32 */
            authorId?: number;
            /** Format: int32 */
            bookId?: number;
            /** Format: date-time */
            date?: string;
            downloadClient?: string | null;
            /** Format: int32 */
            downloadClientId?: number;
            downloadClientName?: string | null;
            downloadId?: string | null;
            /** Format: int32 */
            id?: number;
            isInClient?: boolean;
            protocol?: components["schemas"]["DownloadProtocol"];
            sourceTitle?: string | null;
        };
        IgnoredDownloadResourcePagingResource: {
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            pageSize?: number;
            records?: components["schemas"]["IgnoredDownloadResource"][] | null;
            sortDirection?: components["schemas"]["SortDirection"];
            sortKey?: string | null;
            /** Format: int32 */
            totalRecords?: number;
        };
        ImportListBulkResource: {
            applyTags?: components["schemas"]["ApplyTags"];
            enableAutomaticAdd?: boolean | null;
            ids?: number[] | null;
            /** Format: int32 */
            metadataProfileId?: number | null;
            /** Format: int32 */
            qualityProfileId?: number | null;
            rootFolderPath?: string | null;
            tags?: number[] | null;
        };
        ImportListExclusionBulkResource: {
            ids?: number[] | null;
        };
        ImportListExclusionResource: {
            authorName?: string | null;
            foreignId?: string | null;
            /** Format: int32 */
            id?: number;
            mediaType?: string | null;
        };
        ImportListMonitoringOptions: {
            addMissingAuthors?: boolean;
            audiobookMonitor?: components["schemas"]["MonitorTypes"] | null;
            audiobookMonitored?: boolean | null;
            audiobookMonitorListedBooks?: boolean | null;
            audiobookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            ebookMonitor?: components["schemas"]["MonitorTypes"] | null;
            ebookMonitored?: boolean | null;
            ebookMonitorListedBooks?: boolean | null;
            ebookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            resumePausedAuthors?: boolean;
        };
        /** @enum {string} */
        ImportListMonitorType: "none" | "specificBook" | "entireAuthor";
        ImportListResource: {
            configContract?: string | null;
            readonly definitionName?: string | null;
            enableAutomaticAdd?: boolean;
            fields?: components["schemas"]["Field"][] | null;
            hardcoverAvatarUrl?: string | null;
            hardcoverUsername?: string | null;
            /** Format: int32 */
            id?: number;
            implementation?: string | null;
            implementationName?: string | null;
            infoLink?: string | null;
            listType?: components["schemas"]["ImportListType"];
            message?: components["schemas"]["ProviderMessage"] | null;
            /** Format: int32 */
            metadataProfileId?: number;
            /** Format: date-span */
            minRefreshInterval?: string;
            monitoringOptions?: components["schemas"]["ImportListMonitoringOptions"] | null;
            monitorNewItems?: components["schemas"]["NewItemMonitorTypes"];
            name?: string | null;
            presets?: components["schemas"]["ImportListResource"][] | null;
            /** Format: int32 */
            qualityProfileId?: number;
            rootFolderPath?: string | null;
            shouldMonitor?: components["schemas"]["ImportListMonitorType"];
            shouldMonitorExisting?: boolean;
            shouldSearch?: boolean;
            tags?: number[] | null;
        };
        /** @enum {string} */
        ImportListType: "program" | "goodreads" | "other";
        IndexerBulkResource: {
            applyTags?: components["schemas"]["ApplyTags"];
            enableAutomaticSearch?: boolean | null;
            enableInteractiveSearch?: boolean | null;
            enableRss?: boolean | null;
            ids?: number[] | null;
            /** Format: int32 */
            priority?: number | null;
            tags?: number[] | null;
        };
        IndexerConfigResource: {
            /** Format: int32 */
            id?: number;
            /** Format: int32 */
            maximumSize?: number;
            /** Format: int32 */
            minimumAge?: number;
            /** Format: int32 */
            retention?: number;
            /** Format: int32 */
            rssSyncInterval?: number;
        };
        IndexerFlagResource: {
            /** Format: int32 */
            id?: number;
            name?: string | null;
            readonly nameLower?: string | null;
        };
        IndexerResource: {
            configContract?: string | null;
            readonly definitionName?: string | null;
            /** Format: int32 */
            downloadClientId?: number;
            enable?: boolean;
            enableAutomaticSearch?: boolean;
            enableInteractiveSearch?: boolean;
            enableRss?: boolean;
            fields?: components["schemas"]["Field"][] | null;
            /** Format: int32 */
            id?: number;
            implementation?: string | null;
            implementationName?: string | null;
            infoLink?: string | null;
            message?: components["schemas"]["ProviderMessage"] | null;
            name?: string | null;
            presets?: components["schemas"]["IndexerResource"][] | null;
            /** Format: int32 */
            priority?: number;
            protocol?: components["schemas"]["DownloadProtocol"];
            /** Format: int32 */
            proxyId?: number | null;
            supportsNarratorMetadata?: boolean | null;
            supportsRss?: boolean;
            supportsSearch?: boolean;
            tags?: number[] | null;
        };
        LanguageResource: {
            /** Format: int32 */
            id?: number;
            name?: string | null;
            readonly nameLower?: string | null;
        };
        LibrarySearchAuthor: {
            exactMatch?: boolean;
            /** Format: int32 */
            id?: number;
            images?: components["schemas"]["MediaCover"][] | null;
            name?: string | null;
            selectedPosterHash?: string | null;
        };
        LibrarySearchBook: {
            asin?: string | null;
            audibleASIN?: string | null;
            audnexusAuthorId?: string | null;
            /** Format: int32 */
            authorId?: number;
            authorName?: string | null;
            exactMatch?: boolean;
            foreignAuthorId?: string | null;
            foreignBookId?: string | null;
            goodreadsAuthorId?: string | null;
            goodreadsBookId?: string | null;
            goodreadsWorkId?: string | null;
            googleBooksAuthorId?: string | null;
            googleBooksId?: string | null;
            hardcoverAuthorId?: string | null;
            hardcoverBookId?: string | null;
            /** Format: int32 */
            id?: number;
            images?: components["schemas"]["MediaCover"][] | null;
            localAudiobookBooks?: components["schemas"]["LibrarySearchBookInstance"][] | null;
            localEbookBooks?: components["schemas"]["LibrarySearchBookInstance"][] | null;
            matchedEditionTitle?: string | null;
            mediaType?: string | null;
            monitored?: boolean;
            openLibraryAuthorId?: string | null;
            openLibraryWorkId?: string | null;
            title?: string | null;
            titleSlug?: string | null;
        };
        LibrarySearchBookInstance: {
            hasFiles?: boolean;
            /** Format: int32 */
            id?: number;
            mediaType?: string | null;
            monitored?: boolean;
            narrator?: string | null;
            title?: string | null;
            titleSlug?: string | null;
        };
        LibrarySearchResult: {
            authors?: components["schemas"]["LibrarySearchAuthor"][] | null;
            books?: components["schemas"]["LibrarySearchBook"][] | null;
        };
        LinkAuthorRequest: {
            /** Format: int32 */
            authorId?: number;
            folderPath?: string | null;
        };
        Links: {
            name?: string | null;
            url?: string | null;
        };
        LoadImageRequest: {
            imageUrl?: string | null;
        };
        LoadImageResponseResource: {
            errorCode?: string | null;
            localPath?: string | null;
            message?: string | null;
            status?: string | null;
        };
        LogFileResource: {
            contentsUrl?: string | null;
            downloadUrl?: string | null;
            filename?: string | null;
            /** Format: int32 */
            id?: number;
            /** Format: date-time */
            lastWriteTime?: string;
        };
        LogResource: {
            exception?: string | null;
            exceptionType?: string | null;
            /** Format: int32 */
            id?: number;
            level?: string | null;
            logger?: string | null;
            message?: string | null;
            method?: string | null;
            /** Format: date-time */
            time?: string;
        };
        LogResourcePagingResource: {
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            pageSize?: number;
            records?: components["schemas"]["LogResource"][] | null;
            sortDirection?: components["schemas"]["SortDirection"];
            sortKey?: string | null;
            /** Format: int32 */
            totalRecords?: number;
        };
        ManualImportReplacementFile: {
            associatedPaths?: string[] | null;
            audioProductionType?: string | null;
            /** Format: int32 */
            bookId?: number;
            /** Format: int32 */
            editionId?: number;
            editionTitle?: string | null;
            /** Format: int32 */
            id?: number;
            isGraphicAudio?: boolean;
            isPermanentDelete?: boolean;
            mediaType?: string | null;
            narrator?: string | null;
            path?: string | null;
            quality?: string | null;
            retentionReason?: string | null;
        };
        ManualImportReplacementRequest: {
            files?: components["schemas"]["ManualImportReplacementSelection"][] | null;
        };
        ManualImportReplacementSelection: {
            /** Format: int32 */
            bookId?: number;
            path?: string | null;
        };
        ManualImportResource: {
            additionalFile?: boolean;
            audioProductionOverride?: boolean | null;
            author?: components["schemas"]["AuthorResource"] | null;
            book?: components["schemas"]["BookResource"] | null;
            customFormats?: components["schemas"]["CustomFormatResource"][] | null;
            disableReleaseSwitching?: boolean;
            downloadId?: string | null;
            edition?: components["schemas"]["EditionResource"] | null;
            /** Format: int32 */
            editionId?: number | null;
            foreignEditionId?: string | null;
            /** Format: int32 */
            id?: number;
            /** Format: int32 */
            indexerFlags?: number;
            isGraphicAudio?: boolean;
            name?: string | null;
            path?: string | null;
            quality?: components["schemas"]["QualityModel"] | null;
            /** Format: int32 */
            qualityWeight?: number;
            rejections?: components["schemas"]["Rejection"][] | null;
            releaseGroup?: string | null;
            replaceExistingFiles?: boolean;
            selectByDefault?: boolean | null;
            /** Format: int64 */
            size?: number;
            suggestedAuthorName?: string | null;
            suggestedBookTitle?: string | null;
            suggestedEditionTitle?: string | null;
            suggestedForeignAuthorId?: string | null;
            suggestedForeignBookId?: string | null;
            suggestedForeignEditionId?: string | null;
            tags?: {
                [key: string]: string[] | null;
            } | null;
            warnings?: string[] | null;
        };
        ManualImportUpdateResource: {
            additionalFile?: boolean;
            audioProductionOverride?: boolean | null;
            /** Format: int32 */
            authorId?: number | null;
            /** Format: int32 */
            bookId?: number | null;
            disableReleaseSwitching?: boolean;
            downloadId?: string | null;
            /** Format: int32 */
            editionId?: number | null;
            /** Format: int32 */
            id?: number;
            /** Format: int32 */
            indexerFlags?: number;
            name?: string | null;
            path?: string | null;
            quality?: components["schemas"]["QualityModel"] | null;
            rejections?: components["schemas"]["Rejection"][] | null;
            releaseGroup?: string | null;
            replaceExistingFiles?: boolean;
            suggestedAuthorName?: string | null;
            suggestedBookTitle?: string | null;
            suggestedEditionTitle?: string | null;
            suggestedForeignAuthorId?: string | null;
            suggestedForeignBookId?: string | null;
            suggestedForeignEditionId?: string | null;
            warnings?: string[] | null;
        };
        MatchEvidenceRange: {
            detail?: string | null;
            disposition?: string | null;
            /** Format: int32 */
            end?: number;
            scope?: string | null;
            /** Format: int32 */
            start?: number;
            type?: string | null;
        };
        MatchEvidenceValue: {
            fields?: string[] | null;
            ranges?: components["schemas"]["MatchEvidenceRange"][] | null;
            source?: string | null;
            value?: string | null;
        };
        MatchingLogPreviewEntryResource: {
            authorMatched?: string | null;
            bookMatched?: string | null;
            decision?: string | null;
            editionMatched?: string | null;
            fileName?: string | null;
            matchedEditionTitle?: string | null;
            matchedVia?: string | null;
            mediaType?: string | null;
            path?: string | null;
            reason?: string | null;
            success?: boolean;
            tags?: {
                [key: string]: string[] | null;
            } | null;
            /** Format: int64 */
            timestamp?: number;
            topRejectionDetail?: string | null;
            topRejectionReason?: string | null;
            topRejectionTitle?: string | null;
            uploadEntryJson?: string | null;
        };
        MatchingLogPreviewResource: {
            failedMatchesOnly?: boolean;
            /** Format: int32 */
            logsRotateMinutes?: number;
            /** Format: int32 */
            maxEntries?: number;
            mediaType?: string | null;
            /** Format: int32 */
            minutesBack?: number;
            /** Format: int32 */
            sampleCount?: number;
            samples?: components["schemas"]["MatchingLogPreviewEntryResource"][] | null;
            scope?: string | null;
            /** Format: int32 */
            totalEntries?: number;
        };
        MatchProvenance: {
            authorProviderIds?: string[] | null;
            bookProviderIds?: string[] | null;
            conflictingSignals?: components["schemas"]["MatchSignal"][] | null;
            decisionId?: string | null;
            editionProviderIds?: string[] | null;
            evidenceValues?: components["schemas"]["MatchEvidenceValue"][] | null;
            excludedSignals?: components["schemas"]["MatchSignal"][] | null;
            importDownloadId?: string | null;
            importExcludedSourcePaths?: string[] | null;
            importSourcePaths?: string[] | null;
            /** Format: date-time */
            matchedAtUtc?: string;
            matchedVia?: string | null;
            matcherVersion?: string | null;
            mode?: string | null;
            neutralSignals?: components["schemas"]["MatchSignal"][] | null;
            route?: string | null;
            /** Format: int32 */
            schemaVersion?: number;
            selectionSource?: string | null;
            summary?: string | null;
            supportingSignals?: components["schemas"]["MatchSignal"][] | null;
        };
        MatchSignal: {
            detail?: string | null;
            expected?: string | null;
            field?: string | null;
            observed?: string | null;
            scope?: string | null;
            source?: string | null;
            type?: string | null;
        };
        MediaCover: {
            coverType?: components["schemas"]["MediaCoverTypes"];
            readonly extension?: string | null;
            hash?: string | null;
            remoteUrl?: string | null;
            temporaryUrl?: string | null;
            url?: string | null;
        };
        /** @enum {string} */
        MediaCoverTypes: "unknown" | "poster" | "banner" | "fanart" | "screenshot" | "headshot" | "cover" | "disc" | "logo" | "clearlogo";
        MediaInfoResource: {
            audioBitRate?: string | null;
            audioBits?: string | null;
            /** Format: double */
            audioChannels?: number;
            audioCodec?: string | null;
            audioSampleRate?: string | null;
            /** Format: int32 */
            id?: number;
        };
        MediaManagementConfigResource: {
            allowFingerprinting?: components["schemas"]["AllowFingerprinting"];
            autoAddMissingAuthorsFromCompletedDownloads?: boolean;
            autoUnmonitorPreviouslyDownloadedBooks?: boolean;
            bookMatchingStrictness?: components["schemas"]["BookMatchingStrictness"];
            chmodFolder?: string | null;
            chownGroup?: string | null;
            copyUsingHardlinks?: boolean;
            coverDownloadScope?: components["schemas"]["CoverDownloadScope"];
            createEmptyAuthorFolders?: boolean;
            createEmptyEbookAuthorFolders?: boolean;
            defaultAudiobookRootFolderPath?: string | null;
            defaultEbookRootFolderPath?: string | null;
            deleteEmptyFolders?: boolean;
            downloadPropersAndRepacks?: components["schemas"]["ProperDownloadTypes"];
            extraFileExtensions?: string | null;
            fileDate?: components["schemas"]["FileDateType"];
            granularFileSystemScanning?: boolean;
            /** Format: int32 */
            id?: number;
            importExtraFiles?: boolean;
            /** Format: int32 */
            minimumFreeSpaceWhenImporting?: number;
            recycleBin?: string | null;
            /** Format: int32 */
            recycleBinCleanupDays?: number;
            rescanAfterRefresh?: components["schemas"]["RescanAfterRefreshType"];
            setPermissionsLinux?: boolean;
            skipFreeSpaceCheckWhenImporting?: boolean;
            usePathAsTagsFallback?: boolean;
            watchLibraryForChanges?: boolean;
        };
        MediaTypeConfig: {
            booksToMonitor?: string[] | null;
            /** Format: int32 */
            metadataProfileId?: number | null;
            monitor?: boolean;
            /** Format: int32 */
            monitorExisting?: number | null;
            monitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            monitorFuture?: boolean | null;
            monitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            qualityProfileId?: number | null;
            rootFolderPath?: string | null;
            tags?: number[] | null;
        };
        MediaTypeSettingsResource: {
            /** Format: int32 */
            metadataProfileId?: number | null;
            monitored?: boolean | null;
            /** Format: int32 */
            monitorExisting?: number | null;
            monitorExistingBooks?: boolean | null;
            monitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            monitorFuture?: boolean | null;
            monitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            qualityProfileId?: number | null;
            tags?: number[] | null;
            writeAudioBookShelfCover?: boolean;
            writeAudioBookShelfMetadataJson?: boolean;
        };
        MetadataProfileResource: {
            allowedLanguages?: string | null;
            /** Format: int32 */
            id?: number;
            ignored?: string[] | null;
            /** Format: int32 */
            minPages?: number;
            /** Format: double */
            minPopularity?: number;
            name?: string | null;
            /** Format: int32 */
            profileType?: number;
            skipMissingAsin?: boolean;
            skipMissingDate?: boolean;
            skipMissingIdentifierOmnibus?: boolean;
            skipMissingIsbn?: boolean;
            skipOmnibus?: boolean;
            skipPartsAndSets?: boolean;
            skipSeriesSecondary?: boolean;
        };
        MetadataProviderConfigResource: {
            embedMetadata?: boolean;
            /** Format: int32 */
            id?: number;
            scrubAudioTags?: boolean;
            updateCovers?: boolean;
            writeAudioTags?: components["schemas"]["WriteAudioTagsType"];
            writeBookTags?: components["schemas"]["WriteBookTagsType"];
        };
        MetadataResource: {
            configContract?: string | null;
            readonly definitionName?: string | null;
            enable?: boolean;
            fields?: components["schemas"]["Field"][] | null;
            /** Format: int32 */
            id?: number;
            implementation?: string | null;
            implementationName?: string | null;
            infoLink?: string | null;
            message?: components["schemas"]["ProviderMessage"] | null;
            name?: string | null;
            presets?: components["schemas"]["MetadataResource"][] | null;
            tags?: number[] | null;
        };
        MonitoringResource: {
            monitored?: boolean;
        };
        /** @enum {string} */
        MonitorTypes: "all" | "future" | "missing" | "existing" | "latest" | "first" | "none" | "specificBook" | "unknown";
        NamingConfigResource: {
            authorFolderFormat?: string | null;
            /** Format: int32 */
            colonReplacementFormat?: number;
            ebookAuthorFolderFormat?: string | null;
            /** Format: int32 */
            ebookColonReplacementFormat?: number | null;
            ebookRenameBooks?: boolean | null;
            ebookReplaceIllegalCharacters?: boolean | null;
            ebookStandardBookFormat?: string | null;
            /** Format: int32 */
            id?: number;
            includeAuthorName?: boolean;
            includeBookTitle?: boolean;
            includeQuality?: boolean;
            numberStyle?: string | null;
            renameBooks?: boolean;
            replaceIllegalCharacters?: boolean;
            replaceSpaces?: boolean;
            separator?: string | null;
            standardBookFormat?: string | null;
        };
        NarratorAnalysisResource: {
            /** Format: int32 */
            bookCount?: number;
            hasSequentialOverlap?: boolean;
            isMainNarrator?: boolean;
            isSporadicNarrator?: boolean;
            narrator?: string | null;
            /** Format: double */
            percentage?: number;
        };
        NarratorDiscoveryInfoResource: {
            /** Format: double */
            averageRating?: number;
            /** Format: int32 */
            bookCount?: number;
            bookTitles?: string[] | null;
            hasCompleteSet?: boolean;
            hasExistingVariant?: boolean;
            narratorName?: string | null;
            /** Format: int32 */
            totalBooksInSeries?: number;
        };
        NarratorResource: {
            readonly isCastLabel?: boolean;
            name?: string | null;
        };
        /** @enum {string} */
        NewItemMonitorTypes: "all" | "none" | "new";
        NotificationBulkResource: {
            applyTags?: components["schemas"]["ApplyTags"];
            ids?: number[] | null;
            tags?: number[] | null;
        };
        NotificationResource: {
            audioBookShelfLibraryMappings?: components["schemas"]["AudioBookShelfLibraryMapping"][] | null;
            audioBookShelfLibraryMappingsConfigured?: boolean;
            configContract?: string | null;
            readonly definitionName?: string | null;
            enable?: boolean;
            fields?: components["schemas"]["Field"][] | null;
            /** Format: int32 */
            id?: number;
            implementation?: string | null;
            implementationName?: string | null;
            includeHealthWarnings?: boolean;
            infoLink?: string | null;
            legacyAudiobookLibraryId?: string | null;
            legacyEbookLibraryId?: string | null;
            link?: string | null;
            message?: components["schemas"]["ProviderMessage"] | null;
            name?: string | null;
            onApplicationUpdate?: boolean;
            onAuthorAdded?: boolean;
            onAuthorDelete?: boolean;
            onBookAdded?: boolean;
            onBookDelete?: boolean;
            onBookFileDelete?: boolean;
            onBookFileDeleteForUpgrade?: boolean;
            onBookRetag?: boolean;
            onDownloadFailure?: boolean;
            onGrab?: boolean;
            onHealthIssue?: boolean;
            onImportFailure?: boolean;
            onReleaseImport?: boolean;
            onRename?: boolean;
            onUpgrade?: boolean;
            presets?: components["schemas"]["NotificationResource"][] | null;
            supportsOnApplicationUpdate?: boolean;
            supportsOnAuthorAdded?: boolean;
            supportsOnAuthorDelete?: boolean;
            supportsOnBookAdded?: boolean;
            supportsOnBookDelete?: boolean;
            supportsOnBookFileDelete?: boolean;
            supportsOnBookFileDeleteForUpgrade?: boolean;
            supportsOnBookRetag?: boolean;
            supportsOnDownloadFailure?: boolean;
            supportsOnGrab?: boolean;
            supportsOnHealthIssue?: boolean;
            supportsOnImportFailure?: boolean;
            supportsOnReleaseImport?: boolean;
            supportsOnRename?: boolean;
            supportsOnUpgrade?: boolean;
            tags?: number[] | null;
            testCommand?: string | null;
        };
        PagedBookApiResource: {
            /** Format: int32 */
            offset?: number;
            /** Format: int32 */
            pageSize?: number;
            records?: components["schemas"]["BookResource"][] | null;
            /** Format: int32 */
            totalCount?: number;
        };
        ParsedBookInfo: {
            audioProductionType?: string | null;
            authorName?: string | null;
            authorTitleInfo?: components["schemas"]["AuthorTitleInfo"] | null;
            bookTitle?: string | null;
            discography?: boolean;
            /** Format: int32 */
            discographyEnd?: number;
            /** Format: int32 */
            discographyStart?: number;
            isGraphicAudio?: boolean;
            narrator?: string | null;
            quality?: components["schemas"]["QualityModel"] | null;
            releaseDate?: string | null;
            releaseGroup?: string | null;
            releaseHash?: string | null;
            releaseTitle?: string | null;
            releaseVersion?: string | null;
        };
        ParseResource: {
            author?: components["schemas"]["AuthorResource"] | null;
            books?: components["schemas"]["BookResource"][] | null;
            /** Format: int32 */
            id?: number;
            parsedBookInfo?: components["schemas"]["ParsedBookInfo"] | null;
            title?: string | null;
        };
        PatternAst: {
            nodesById?: {
                [key: string]: components["schemas"]["PatternNode"];
            } | null;
            rootIds?: string[] | null;
        };
        PatternNode: {
            id?: string | null;
            readonly kind?: string | null;
        };
        PendingAuthorExistenceResource: {
            /** Format: int32 */
            attemptCount?: number | null;
            /** Format: int32 */
            authorId?: number | null;
            authorName?: string | null;
            exists?: boolean;
            /** Format: date-time */
            nextAttempt?: string | null;
            pending?: boolean;
            /** Format: int32 */
            pendingId?: number | null;
            status?: string | null;
        };
        PendingAuthorImportResource: {
            /**
             * Format: int32
             * @description Observational retry count; it is not a terminal-failure threshold.
             */
            attemptCount?: number;
            audiobookBooksToMonitor?: string[] | null;
            audiobookBooksToSearch?: string[] | null;
            /** Format: int32 */
            audiobookMetadataProfileId?: number | null;
            audiobookMonitored?: boolean | null;
            audiobookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            audiobookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            audiobookQualityProfileId?: number | null;
            audiobookRootFolderPath?: string | null;
            audiobookStatus?: string | null;
            audiobookTags?: number[] | null;
            authorName?: string | null;
            correlationId?: string | null;
            /** Format: date-time */
            createdAt?: string;
            ebookBooksToMonitor?: string[] | null;
            ebookBooksToSearch?: string[] | null;
            /** Format: int32 */
            ebookMetadataProfileId?: number | null;
            ebookMonitored?: boolean | null;
            ebookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            ebookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            ebookQualityProfileId?: number | null;
            ebookRootFolderPath?: string | null;
            ebookStatus?: string | null;
            ebookTags?: number[] | null;
            /** Format: int32 */
            id?: number;
            /** Format: date-time */
            lastAttemptAt?: string | null;
            lastError?: string | null;
            lastSelectedMediaType?: string | null;
            /**
             * Format: int32
             * @description Zero means the transient/not-ready retry lifecycle is unbounded. Typed 404/409 outcomes stop automatic retrying instead.
             */
            maxAttempts?: number;
            /** Format: date-time */
            nextAttemptAt?: string;
            overallStatus?: string | null;
            providerId?: string | null;
            providerPrefix?: string | null;
            requestedBy?: string | null;
            searchForMissingBooks?: boolean;
            sourceApplication?: string | null;
            tags?: number[] | null;
            /** Format: date-time */
            updatedAt?: string | null;
        };
        PendingAuthorImportResourcePagingResource: {
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            pageSize?: number;
            records?: components["schemas"]["PendingAuthorImportResource"][] | null;
            sortDirection?: components["schemas"]["SortDirection"];
            sortKey?: string | null;
            /** Format: int32 */
            totalRecords?: number;
        };
        PendingBookRequestResource: {
            message?: string | null;
            /** Format: int32 */
            pendingId?: number;
        };
        PendingImportMediaProfileOptionsResource: {
            metadataProfiles?: components["schemas"]["PendingImportProfileOptionResource"][] | null;
            qualityProfiles?: components["schemas"]["PendingImportProfileOptionResource"][] | null;
            rootFolders?: components["schemas"]["PendingImportRootFolderOptionResource"][] | null;
        };
        PendingImportProfileOptionResource: {
            /** Format: int32 */
            id?: number;
            name?: string | null;
        };
        PendingImportProfileOptionsResource: {
            all?: components["schemas"]["PendingImportMediaProfileOptionsResource"] | null;
            audiobook?: components["schemas"]["PendingImportMediaProfileOptionsResource"] | null;
            ebook?: components["schemas"]["PendingImportMediaProfileOptionsResource"] | null;
        };
        PendingImportRootFolderOptionResource: {
            name?: string | null;
            path?: string | null;
        };
        PingResource: {
            status?: string | null;
        };
        PreviewRequest: {
            ast?: components["schemas"]["PatternAst"] | null;
            pattern?: string | null;
            sample?: components["schemas"]["SampleContext"] | null;
        };
        ProblemDetails: {
            detail?: string | null;
            instance?: string | null;
            /** Format: int32 */
            status?: number | null;
            title?: string | null;
            type?: string | null;
        } & {
            [key: string]: unknown;
        };
        ProfileFormatItemResource: {
            builtInKey?: string | null;
            /** Format: int32 */
            format?: number;
            /** Format: int32 */
            id?: number;
            name?: string | null;
            /** Format: int32 */
            score?: number;
        };
        /** @enum {string} */
        ProfileType: "audiobook" | "ebook";
        /** @enum {string} */
        ProperDownloadTypes: "preferAndUpgrade" | "doNotUpgrade" | "doNotPrefer";
        ProviderAmbiguityCandidateResource: {
            authorName?: string | null;
            disambiguation?: string | null;
            entityType?: string | null;
            foreignAuthorId?: string | null;
            hasFiles?: boolean | null;
            /** Format: int32 */
            id?: number;
            mediaType?: string | null;
            monitored?: boolean | null;
            narrator?: string | null;
            title?: string | null;
            titleSlug?: string | null;
        };
        ProviderAmbiguityResource: {
            candidates?: components["schemas"]["ProviderAmbiguityCandidateResource"][] | null;
            entityType?: string | null;
            error?: string | null;
            field?: string | null;
            mediaType?: string | null;
            message?: string | null;
            providerId?: string | null;
        };
        ProviderMessage: {
            message?: string | null;
            type?: components["schemas"]["ProviderMessageType"];
        };
        /** @enum {string} */
        ProviderMessageType: "info" | "warning" | "error";
        /** @enum {string} */
        ProxyMode: "disabled" | "indexerOnly" | "proxyEverything";
        ProxyResource: {
            hostname?: string | null;
            /** Format: int32 */
            id?: number;
            name?: string | null;
            password?: string | null;
            /** Format: int32 */
            port?: number;
            type?: components["schemas"]["ProxyType"];
            username?: string | null;
        };
        ProxyTestRequest: {
            proxyHostname?: string | null;
            proxyPassword?: string | null;
            /** Format: int32 */
            proxyPort?: number;
            proxyType?: components["schemas"]["ProxyType"];
            proxyUsername?: string | null;
        };
        ProxyTestResult: {
            isValid?: boolean;
            message?: string | null;
            /** Format: date-span */
            responseTime?: string | null;
        };
        /** @enum {string} */
        ProxyType: "http" | "socks4" | "socks5";
        Quality: {
            /** Format: int32 */
            id?: number;
            isConversionTarget?: boolean;
            name?: string | null;
        };
        QualityDefinitionResource: {
            groupName?: string | null;
            /** Format: int32 */
            groupWeight?: number;
            /** Format: int32 */
            id?: number;
            /** Format: double */
            maxSize?: number | null;
            /** Format: double */
            minSize?: number | null;
            quality?: components["schemas"]["Quality"] | null;
            title?: string | null;
            /** Format: int32 */
            weight?: number;
        };
        QualityModel: {
            quality?: components["schemas"]["Quality"] | null;
            revision?: components["schemas"]["Revision"] | null;
        };
        QualityProfileQualityItemResource: {
            allowed?: boolean;
            /** Format: int32 */
            id?: number;
            items?: components["schemas"]["QualityProfileQualityItemResource"][] | null;
            name?: string | null;
            quality?: components["schemas"]["Quality"] | null;
        };
        QualityProfileResource: {
            confirmAutomaticUpgrades?: boolean;
            convertMp3ToM4b?: boolean;
            /** Format: int32 */
            convertToQualityId?: number | null;
            /** Format: int32 */
            cutoff?: number;
            /** Format: int32 */
            cutoffFormatScore?: number;
            formatItems?: components["schemas"]["ProfileFormatItemResource"][] | null;
            /** Format: int32 */
            id?: number;
            items?: components["schemas"]["QualityProfileQualityItemResource"][] | null;
            /** Format: int32 */
            minFormatScore?: number;
            name?: string | null;
            preferCustomFormatsOverQuality?: boolean;
            profileType?: components["schemas"]["ProfileType"];
            upgradeAllowed?: boolean;
        };
        QueueAuthorRequest: {
            audiobook?: components["schemas"]["MediaTypeConfig"] | null;
            authorName?: string | null;
            ebook?: components["schemas"]["MediaTypeConfig"] | null;
            providerId?: string | null;
            requestedBy?: string | null;
            searchForMissingBooks?: boolean | null;
            sourceApplication?: string | null;
            tags?: number[] | null;
        };
        QueueAuthorResponseResource: {
            message?: string | null;
            /** Format: int32 */
            pendingId?: number;
            providerId?: string | null;
            status?: string | null;
        };
        QueueBulkResource: {
            ids?: number[] | null;
        };
        QueueResource: {
            /** Format: date-time */
            added?: string | null;
            author?: components["schemas"]["AuthorResource"] | null;
            /** Format: int32 */
            authorId?: number | null;
            awaitingImportConfirmation?: boolean;
            book?: components["schemas"]["BookResource"] | null;
            /** Format: int32 */
            bookId?: number | null;
            canCancelConversion?: boolean;
            canRetryImport?: boolean;
            conversionMessage?: string | null;
            /** Format: double */
            conversionProgress?: number | null;
            conversionStatus?: string | null;
            convertToQuality?: string | null;
            /** Format: int32 */
            convertToQualityId?: number | null;
            customFormats?: components["schemas"]["CustomFormatResource"][] | null;
            /** Format: int32 */
            customFormatScore?: number;
            downloadClient?: string | null;
            downloadClientHasPostImportCategory?: boolean;
            downloadForced?: boolean;
            downloadId?: string | null;
            errorMessage?: string | null;
            /** Format: date-time */
            estimatedCompletionTime?: string | null;
            /** Format: int32 */
            id?: number;
            indexer?: string | null;
            outputPath?: string | null;
            protocol?: components["schemas"]["DownloadProtocol"];
            quality?: components["schemas"]["QualityModel"] | null;
            /** Format: double */
            size?: number;
            /** Format: double */
            sizeleft?: number;
            status?: string | null;
            statusMessages?: components["schemas"]["TrackedDownloadStatusMessage"][] | null;
            /** Format: date-span */
            timeleft?: string | null;
            title?: string | null;
            trackedDownloadState?: components["schemas"]["TrackedDownloadState"] | null;
            trackedDownloadStatus?: components["schemas"]["TrackedDownloadStatus"] | null;
        };
        QueueResourcePagingResource: {
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            pageSize?: number;
            records?: components["schemas"]["QueueResource"][] | null;
            sortDirection?: components["schemas"]["SortDirection"];
            sortKey?: string | null;
            /** Format: int32 */
            totalRecords?: number;
        };
        QueueStatusResource: {
            /** Format: int32 */
            count?: number;
            errors?: boolean;
            /** Format: int32 */
            id?: number;
            /** Format: int32 */
            totalCount?: number;
            /** Format: int32 */
            unknownCount?: number;
            unknownErrors?: boolean;
            unknownWarnings?: boolean;
            warnings?: boolean;
        };
        Ratings: {
            /** Format: double */
            readonly popularity?: number;
            /** Format: double */
            value?: number;
            /** Format: int32 */
            votes?: number;
        };
        Rejection: {
            canBypass?: boolean;
            category?: string | null;
            readonly isHardFilter?: boolean;
            readonly isLanguageFilter?: boolean;
            readonly isQualityFilter?: boolean;
            readonly isSoftFilter?: boolean;
            reason?: string | null;
            /** Format: int32 */
            severity?: number;
            type?: components["schemas"]["RejectionType"];
        };
        RejectionDetail: {
            canBypass?: boolean;
            category?: string | null;
            reason?: string | null;
            /** Format: int32 */
            severity?: number;
            type?: string | null;
        };
        /** @enum {string} */
        RejectionType: "permanent" | "temporary";
        ReleaseProfileResource: {
            enabled?: boolean;
            /** Format: int32 */
            id?: number;
            ignored?: string[] | null;
            /** Format: int32 */
            indexerId?: number;
            required?: string[] | null;
            tags?: number[] | null;
        };
        ReleaseResource: {
            /** Format: int32 */
            age?: number;
            /** Format: double */
            ageHours?: number;
            /** Format: double */
            ageMinutes?: number;
            airDate?: string | null;
            allDetectedFormats?: string | null;
            approved?: boolean;
            /** Format: int32 */
            authorId?: number | null;
            authorName?: string | null;
            autoPickReasons?: string[] | null;
            /** Format: int32 */
            bookId?: number | null;
            bookTitle?: string | null;
            canBypassFilters?: boolean;
            commentUrl?: string | null;
            customFormats?: components["schemas"]["CustomFormatResource"][] | null;
            /** Format: int32 */
            customFormatScore?: number;
            discography?: boolean;
            displayTitle?: string | null;
            downloadAllowed?: boolean;
            downloadClient?: string | null;
            /** Format: int32 */
            downloadClientId?: number | null;
            downloadUrl?: string | null;
            duration?: string | null;
            /** Format: date-time */
            expiresAt?: string | null;
            formatType?: string | null;
            guid?: string | null;
            hasHardFilters?: boolean;
            hasSoftFilters?: boolean;
            /** Format: int32 */
            id?: number;
            indexer?: string | null;
            /** Format: int32 */
            indexerFlags?: number;
            /** Format: int32 */
            indexerId?: number;
            infoHash?: string | null;
            infoUrl?: string | null;
            isGrabbed?: boolean;
            isGraphicAudio?: boolean;
            isMultiFormat?: boolean;
            isPreferredChoice?: boolean;
            /** Format: int32 */
            leechers?: number | null;
            magnetUrl?: string | null;
            matchedTitle?: string | null;
            /** Format: int32 */
            matchedTitleCharEnd?: number | null;
            /** Format: int32 */
            matchedTitleCharStart?: number | null;
            narrator?: string | null;
            protocol?: components["schemas"]["DownloadProtocol"];
            /** Format: date-time */
            publishDate?: string;
            quality?: components["schemas"]["QualityModel"] | null;
            /** Format: int32 */
            qualityWeight?: number;
            /** Format: int32 */
            rank?: number;
            rejected?: boolean;
            rejectionDetails?: components["schemas"]["RejectionDetail"][] | null;
            rejections?: string[] | null;
            releaseGroup?: string | null;
            releaseHash?: string | null;
            /** Format: int32 */
            releaseWeight?: number;
            sceneSource?: boolean;
            /** Format: int32 */
            searchedBookId?: number | null;
            searchId?: string | null;
            /** Format: int32 */
            seeders?: number | null;
            /** Format: int64 */
            size?: number;
            subGroup?: string | null;
            temporarilyRejected?: boolean;
            title?: string | null;
        };
        ReleaseSearchResponse: {
            filterSummary?: components["schemas"]["FilterSummary"] | null;
            hiddenReleases?: components["schemas"]["ReleaseResource"][] | null;
            /** Format: int32 */
            indexersFailed?: number;
            /** Format: int32 */
            indexersQueried?: number;
            releases?: components["schemas"]["ReleaseResource"][] | null;
            /** Format: int32 */
            siblingBookId?: number | null;
            siblingMediaType?: string | null;
            siblingToggleDisabledReason?: string | null;
            siblingToggleEnabled?: boolean;
        };
        RemotePathMappingResource: {
            /** Format: int32 */
            downloadClientId: number;
            host?: string | null;
            /** Format: int32 */
            id?: number;
            localPath?: string | null;
            remotePath?: string | null;
        };
        RemotePathMappingSuggestionsResource: {
            chaptarrPaths?: string[] | null;
            downloadClientError?: string | null;
            downloadClientPaths?: string[] | null;
        };
        RemotePathMappingTestResource: {
            /** Format: int32 */
            downloadClientId?: number;
            downloadClientItemMappedPath?: string | null;
            downloadClientItemPathChecked?: boolean;
            downloadClientItemPathExists?: boolean;
            downloadClientItemPathWritable?: boolean;
            downloadClientMatchedPath?: string | null;
            downloadClientPathChecked?: boolean;
            downloadClientPathMatched?: boolean;
            downloadClientTestError?: string | null;
            host?: string | null;
            isMapped?: boolean;
            localPath?: string | null;
            localPathExists?: boolean;
            localPathWritable?: boolean;
            mappedPath?: string | null;
            mappedPathExists?: boolean;
            mappedPathWritable?: boolean;
            remotePath?: string | null;
        };
        RenameBookResource: {
            /** Format: int32 */
            authorId?: number;
            /** Format: int32 */
            bookFileId?: number;
            /** Format: int32 */
            bookId?: number;
            canOrganize?: boolean;
            /** Format: int32 */
            editionId?: number;
            existingPath?: string | null;
            /** Format: int32 */
            id?: number;
            newPath?: string | null;
            reason?: string | null;
        };
        /** @enum {string} */
        RescanAfterRefreshType: "always" | "afterManual" | "never";
        RetagBookResource: {
            /** Format: int32 */
            authorId?: number;
            /** Format: int32 */
            bookFileId?: number;
            /** Format: int32 */
            bookId?: number;
            changes?: components["schemas"]["TagDifference"][] | null;
            /** Format: int32 */
            id?: number;
            path?: string | null;
            trackNumbers?: number[] | null;
        };
        Revision: {
            isRepack?: boolean;
            /** Format: int32 */
            real?: number;
            /** Format: int32 */
            version?: number;
        };
        RootFolderResource: {
            accessible?: boolean;
            audiobook?: components["schemas"]["MediaTypeSettingsResource"] | null;
            /** Format: int32 */
            audiobookMetadataProfileId?: number | null;
            audiobookMonitored?: boolean | null;
            /** Format: int32 */
            audiobookMonitorExisting?: number | null;
            audiobookMonitorExistingBooks?: boolean | null;
            audiobookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            audiobookMonitorFuture?: boolean | null;
            audiobookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            audiobookQualityProfileId?: number | null;
            audiobookTags?: number[] | null;
            audiobookWriteAudioBookShelfCover?: boolean | null;
            audiobookWriteAudioBookShelfMetadataJson?: boolean | null;
            defaultSyncMonitoredAcrossFormats?: boolean | null;
            defaultTags?: number[] | null;
            ebook?: components["schemas"]["MediaTypeSettingsResource"] | null;
            /** Format: int32 */
            ebookMetadataProfileId?: number | null;
            ebookMonitored?: boolean | null;
            /** Format: int32 */
            ebookMonitorExisting?: number | null;
            ebookMonitorExistingBooks?: boolean | null;
            ebookMonitorExistingMode?: components["schemas"]["MonitorTypes"] | null;
            ebookMonitorFuture?: boolean | null;
            ebookMonitorNewItems?: components["schemas"]["NewItemMonitorTypes"] | null;
            /** Format: int32 */
            ebookQualityProfileId?: number | null;
            ebookTags?: number[] | null;
            ebookWriteAudioBookShelfCover?: boolean | null;
            ebookWriteAudioBookShelfMetadataJson?: boolean | null;
            /** Format: int32 */
            folderType: number;
            /** Format: int64 */
            freeSpace?: number | null;
            host?: string | null;
            /** Format: int32 */
            id?: number;
            isCalibreLibrary?: boolean;
            isEffectiveDefaultAudiobook?: boolean;
            isEffectiveDefaultEbook?: boolean;
            library?: string | null;
            name?: string | null;
            outputFormat?: string | null;
            outputProfile?: string | null;
            password?: string | null;
            path?: string | null;
            placeEbooksWithAudiobooks?: boolean;
            /** Format: int32 */
            port?: number;
            /** Format: int64 */
            totalSpace?: number | null;
            urlBase?: string | null;
            username?: string | null;
            useSsl?: boolean;
        };
        /** @enum {string} */
        RuntimeMode: "console" | "service" | "tray";
        SampleContext: {
            audioProductionType?: string | null;
            authorName?: string | null;
            bookTitle?: string | null;
            isGraphicAudio?: boolean;
            narratorName?: string | null;
            narratorNames?: string[] | null;
            publisher?: string | null;
            quality?: string | null;
            seriesPosition?: string | null;
            seriesTitle?: string | null;
            year?: string | null;
        };
        SearchResource: {
            author?: components["schemas"]["AuthorResource"] | null;
            book?: components["schemas"]["BookResource"] | null;
            /** Format: int32 */
            existingLocalId?: number | null;
            foreignId?: string | null;
            /** Format: int32 */
            id?: number;
            /** Format: int32 */
            metadataBookCount?: number | null;
            providerId?: string | null;
            series?: components["schemas"]["SeriesResource"] | null;
        };
        SelectedSeriesBook: {
            authorName?: string | null;
            foreignAuthorId?: string | null;
            foreignBookId?: string | null;
        };
        SelectOption: {
            hint?: string | null;
            name?: string | null;
            /** Format: int32 */
            order?: number;
            /** Format: int32 */
            value?: number;
        };
        SendMatchingLogsCommand: {
            clientUserAgent?: string | null;
            readonly completionMessage?: string | null;
            /** Format: int32 */
            daysBack?: number;
            readonly diskAccessGroup?: string | null;
            failedMatchesOnly?: boolean;
            readonly isExclusive?: boolean;
            readonly isLongRunning?: boolean;
            readonly isTypeExclusive?: boolean;
            /** Format: date-time */
            lastExecutionTime?: string | null;
            /** Format: date-time */
            lastStartTime?: string | null;
            /** Format: int32 */
            maxEntries?: number;
            mediaType?: string | null;
            /** Format: int32 */
            minutesBack?: number | null;
            readonly name?: string | null;
            progressMessage?: string | null;
            readonly requiresDiskAccess?: boolean;
            readonly sendUpdatesToClient?: boolean;
            specificFilePaths?: string[] | null;
            readonly supportsCancellation?: boolean;
            suppressMessages?: boolean;
            trigger?: components["schemas"]["CommandTrigger"];
            unmappedFiles?: components["schemas"]["UnmappedFilesSelection"] | null;
            readonly updateScheduledTask?: boolean;
        };
        SeriesBookLinkResource: {
            /** Format: int32 */
            bookId?: number;
            /** Format: int32 */
            id?: number;
            position?: string | null;
            /**
             * Format: double
             * @description Presentation order derived from the original series position.
             */
            readonly positionOrder?: number;
            /** Format: int32 */
            seriesId?: number;
            /** Format: int32 */
            seriesPosition?: number;
        };
        SeriesBookResource: {
            authorName?: string | null;
            foreignAuthorId?: string | null;
            foreignBookId?: string | null;
            images?: components["schemas"]["MediaCover"][] | null;
            overview?: string | null;
            position?: string | null;
            ratings?: components["schemas"]["Ratings"] | null;
            /** Format: date-time */
            releaseDate?: string | null;
            title?: string | null;
        };
        SeriesLookupResource: {
            books?: components["schemas"]["SeriesBookResource"][] | null;
            description?: string | null;
            foreignSeriesId?: string | null;
            /** Format: int32 */
            primaryWorkCount?: number;
            title?: string | null;
            titleSlug?: string | null;
            /** Format: int32 */
            workCount?: number;
        };
        SeriesNarratorAnalysisResource: {
            /** Format: int32 */
            booksWithoutNarratorCount?: number;
            narratorAnalysis?: components["schemas"]["NarratorAnalysisResource"][] | null;
            preferredNarrator?: string | null;
            sequentialOverlapNarrators?: string[] | null;
            /** Format: int32 */
            seriesId?: number;
            seriesTitle?: string | null;
            /** Format: int32 */
            totalBooksInSeries?: number;
        };
        SeriesNarratorDiscoveryResource: {
            completeNarrators?: components["schemas"]["NarratorDiscoveryInfoResource"][] | null;
            existingVariants?: components["schemas"]["SeriesResource"][] | null;
            partialNarrators?: components["schemas"]["NarratorDiscoveryInfoResource"][] | null;
            recommendedNarrator?: components["schemas"]["NarratorDiscoveryInfoResource"] | null;
            /** Format: int32 */
            seriesId?: number;
        };
        SeriesNarratorInheritanceResource: {
            booksWithoutNarrator?: components["schemas"]["BookNarratorInheritanceInfo"][] | null;
            canApplyInheritance?: boolean;
            preferredSeriesNarrator?: string | null;
            /** Format: int32 */
            seriesId?: number;
            seriesTitle?: string | null;
        };
        SeriesNarratorPreferenceRequest: {
            applyToAllBooks?: boolean;
            narrator?: string | null;
            overrideExisting?: boolean;
        };
        SeriesNarratorPreferenceResponseResource: {
            appliedToBooks?: boolean;
            message?: string | null;
        };
        SeriesNarratorSearchResource: {
            errorMessage?: string | null;
            foundNarrators?: string[] | null;
            recommendedNarrator?: string | null;
            /** Format: int32 */
            searchDurationMs?: number;
            /** Format: int32 */
            seriesId?: number;
            seriesTitle?: string | null;
            success?: boolean;
        };
        SeriesResource: {
            books?: components["schemas"]["SeriesBookResource"][] | null;
            description?: string | null;
            foreignSeriesId?: string | null;
            /** Format: int32 */
            id?: number;
            images?: components["schemas"]["MediaCover"][] | null;
            links?: components["schemas"]["SeriesBookLinkResource"][] | null;
            localSeriesId?: string | null;
            mediaType?: string | null;
            narrator?: string | null;
            /** Format: int32 */
            primaryWorkCount?: number;
            title?: string | null;
            titleSlug?: string | null;
            /** Format: int32 */
            workCount?: number;
        };
        SetPrimaryPhotoRequest: {
            /** Format: int32 */
            photoId?: number | null;
            photoUrl?: string | null;
        };
        /** @enum {string} */
        SettingsBackupCategory: "indexers" | "downloadClients" | "connections" | "profiles" | "mediaManagement" | "metadataServer" | "proxies" | "hardcover" | "remotePathMappings" | "uiSettings";
        SettingsBackupCreateRequest: {
            categories?: components["schemas"]["SettingsBackupCategory"][] | null;
            fileName?: string | null;
            overwriteExistingFile?: boolean;
            passphrase?: string | null;
            rootFolder?: string | null;
        };
        SettingsBackupFileInfo: {
            /** Format: date-time */
            lastWriteTimeUtc?: string;
            name?: string | null;
            path?: string | null;
            /** Format: int64 */
            size?: number;
        };
        SettingsBackupLocation: {
            exists?: boolean;
            path?: string | null;
            warning?: string | null;
            writable?: boolean;
        };
        /** @enum {string} */
        SettingsBackupRestoreMode: "overwrite" | "merge";
        SettingsBackupRestoreRequest: {
            categories?: components["schemas"]["SettingsBackupCategory"][] | null;
            filePath?: string | null;
            mode?: components["schemas"]["SettingsBackupRestoreMode"];
            passphrase?: string | null;
            preview?: boolean;
        };
        SettingsBackupRestoreResult: {
            applied?: string[] | null;
            warnings?: string[] | null;
            wouldRemove?: string[] | null;
        };
        SettingsBackupResult: {
            counts?: {
                [key: string]: number;
            } | null;
            path?: string | null;
            warnings?: string[] | null;
        };
        /** @enum {string} */
        SortDirection: "default" | "ascending" | "descending";
        SystemResetResource: {
            message?: string | null;
        };
        SystemResource: {
            appData?: string | null;
            appName?: string | null;
            authentication?: components["schemas"]["AuthenticationType"];
            branch?: string | null;
            /** Format: date-time */
            buildTime?: string;
            databaseType?: components["schemas"]["DatabaseType"];
            databaseVersion?: string | null;
            installationId?: string | null;
            instanceName?: string | null;
            isAdmin?: boolean;
            isDebug?: boolean;
            isDocker?: boolean;
            isLinux?: boolean;
            isNetCore?: boolean;
            isOsx?: boolean;
            isProduction?: boolean;
            isUserInteractive?: boolean;
            isWindows?: boolean;
            /** Format: int32 */
            migrationVersion?: number;
            mode?: components["schemas"]["RuntimeMode"];
            osName?: string | null;
            osVersion?: string | null;
            packageAuthor?: string | null;
            packageUpdateMechanism?: components["schemas"]["UpdateMechanism"];
            packageUpdateMechanismMessage?: string | null;
            packageVersion?: string | null;
            runtimeName?: string | null;
            runtimeVersion?: string | null;
            /** Format: date-time */
            startTime?: string;
            startupPath?: string | null;
            urlBase?: string | null;
            version?: string | null;
        };
        SystemRestartResource: {
            restarting?: boolean;
        };
        SystemShutdownResource: {
            shuttingDown?: boolean;
        };
        SystemStatisticsResource: {
            /** Format: int32 */
            audiobookCount?: number;
            /** Format: int32 */
            audiobooksMonitored?: number;
            /** Format: int32 */
            authorCount?: number;
            /** Format: int32 */
            ebookCount?: number;
            /** Format: int32 */
            ebooksMonitored?: number;
            /** Format: int32 */
            fileCount?: number;
            /** Format: int32 */
            id?: number;
            /** Format: int32 */
            monitoredBooks?: number;
            /** Format: int32 */
            totalBooks?: number;
            /** Format: int64 */
            totalFileSize?: number;
        };
        TagDetailsResource: {
            authorIds?: number[] | null;
            delayProfileIds?: number[] | null;
            downloadClientIds?: number[] | null;
            /** Format: int32 */
            id?: number;
            importListIds?: number[] | null;
            indexerIds?: number[] | null;
            label?: string | null;
            notificationIds?: number[] | null;
            restrictionIds?: number[] | null;
        };
        TagDifference: {
            field?: string | null;
            newValue?: string | null;
            oldValue?: string | null;
        };
        TagResource: {
            /** Format: int32 */
            id?: number;
            label?: string | null;
        };
        TaskResource: {
            /** Format: int32 */
            id?: number;
            /** Format: int32 */
            interval?: number;
            /** Format: date-span */
            readonly lastDuration?: string;
            /** Format: date-time */
            lastExecution?: string;
            /** Format: date-time */
            lastStartTime?: string;
            name?: string | null;
            /** Format: date-time */
            nextExecution?: string;
            taskName?: string | null;
        };
        /** @enum {string} */
        TrackedDownloadState: "downloading" | "downloadFailed" | "downloadFailedPending" | "importPending" | "importing" | "imported" | "ignored" | "importBlocked";
        /** @enum {string} */
        TrackedDownloadStatus: "ok" | "warning" | "error";
        TrackedDownloadStatusMessage: {
            messages?: string[] | null;
            title?: string | null;
        };
        UiConfigResource: {
            addNewDefaultMediaType?: string | null;
            calendarWeekColumnHeader?: string | null;
            enableColorImpairedMode?: boolean;
            /** Format: int32 */
            firstDayOfWeek?: number;
            /** Format: int32 */
            id?: number;
            longDateFormat?: string | null;
            shortDateFormat?: string | null;
            showRelativeDates?: boolean;
            theme?: string | null;
            timeFormat?: string | null;
            /** Format: int32 */
            uiLanguage?: number;
        };
        UnmappedFilesSelection: {
            bookFileIds?: number[] | null;
            exceptBookFileIds?: number[] | null;
            scope?: string | null;
        };
        UpdateChanges: {
            fixed?: string[] | null;
            new?: string[] | null;
        };
        /** @enum {string} */
        UpdateMechanism: "builtIn" | "script" | "external" | "apt" | "docker";
        UpdateResource: {
            branch?: string | null;
            changes?: components["schemas"]["UpdateChanges"] | null;
            fileName?: string | null;
            hash?: string | null;
            /** Format: int32 */
            id?: number;
            installable?: boolean;
            installed?: boolean;
            /** Format: date-time */
            installedOn?: string | null;
            latest?: boolean;
            /** Format: date-time */
            releaseDate?: string;
            url?: string | null;
            version?: string | null;
        };
        ValidateRequest: {
            ast?: components["schemas"]["PatternAst"] | null;
            pattern?: string | null;
        };
        /** @enum {string} */
        WriteAudioTagsType: "no" | "newFiles" | "allFiles" | "sync";
        /** @enum {string} */
        WriteBookTagsType: "newFiles" | "allFiles" | "sync";
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export type operations = Record<string, never>;
