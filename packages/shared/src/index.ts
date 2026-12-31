// SPDX-License-Identifier: AGPL-3.0-or-later
// Point d'entrée du paquet partagé. Les sous-modules (schemas, constants, theme,
// i18n, puis format) sont ajoutés au fil des phases.

export { APP_NAME, SOURCE_CODE_URL, UPSTREAM_PROJECT_URL } from './constants/app';
export {
  CSRF_HEADER,
  LOGIN_THROTTLE,
  PASSWORD_MIN_LENGTH,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
} from './constants/auth';
export {
  DEFAULT_LOCALE,
  LOCALE_INFO,
  SUPPORTED_LOCALES,
  isLocale,
  matchLocale,
  parseAcceptLanguage,
  preferredLocale,
  type Locale,
  type LocaleInfo,
} from './constants/i18n';
export { flattenMessages, loadMessages, type MessageCatalog } from './i18n/catalogs';
export { IcuMessageCache, type IcuErrorHandler, type MessageValues } from './i18n/icu';
export {
  AVATAR_MAX_BYTES,
  AVATAR_MIME_TYPES,
  BOOK_VIEW_MODES,
  DEFAULT_DOCK,
  DISPLAY_NAME_MAX_LENGTH,
  DOCK_ENTRIES,
  DOCK_MAX_ENTRIES,
  DOWNLOAD_SORTS,
  LIBRARY_VIEW_MODES,
  SIDEBAR_ITEM_KEY_PATTERN,
  SIDEBAR_MAX_ITEMS,
  SIDEBAR_SECTIONS,
  TORRENT_VIEWS,
  type AvatarMimeType,
  type BookViewMode,
  type DockEntry,
  type SidebarSection,
  type DownloadSort,
  type LibraryViewMode,
  type TorrentView,
} from './constants/profile';
export {
  ECO_REFRESH_FACTOR,
  FAST_REFRESH,
  MIN_REFRESH_MS,
  REFRESH_FAMILIES,
  REFRESH_RATES,
  refreshInterval,
  type RefreshFamily,
  type RefreshRate,
} from './constants/refresh';
export { MEDIA_TYPES, USER_ROLES, type MediaType, type UserRole } from './constants/domain';
export {
  authUserSchema,
  csrfTokenResponseSchema,
  loginRequestSchema,
  loginResponseSchema,
  loginThrottledDetailsSchema,
  logoutRequestSchema,
  type AuthUser,
  type CsrfTokenResponse,
  type LoginRequest,
  type LoginResponse,
  type LogoutRequest,
} from './schemas/auth';
export {
  API_ERROR_CODES,
  apiErrorSchema,
  type ApiErrorBody,
  type ApiErrorCode,
} from './schemas/errors';
export {
  bootstrapInstanceSchema,
  bootstrapResponseSchema,
  bootstrapServiceSchema,
  bootstrapServicesSchema,
  type BootstrapResponse,
  type BootstrapServices,
} from './schemas/bootstrap';
export {
  HEALTH_FLAT_SERVICES,
  MONITORED_FLAT_SERVICES,
  appHealthResponseSchema,
  instanceHealthSchema,
  serviceDiagnosisResponseSchema,
  servicesHealthResponseSchema,
  type AppHealthResponse,
  type ServiceDiagnosisResponse,
  type ServicesHealthResponse,
} from './schemas/health';
export {
  SETUP_NEXT_STEPS,
  setupAdminRequestSchema,
  setupAdminResponseSchema,
  setupLocaleRequestSchema,
  setupStateResponseSchema,
  type SetupAdminRequest,
  type SetupAdminResponse,
  type SetupLocaleRequest,
  type SetupNextStep,
  type SetupStateResponse,
} from './schemas/setup';
export {
  profileResponseSchema,
  profileUpdateRequestSchema,
  profileWatchlistItemSchema,
  DEFAULT_SIDEBAR_LAYOUT,
  DEFAULT_USER_PREFERENCES,
  UPCOMING_SCOPES,
  dockSchema,
  parseSidebarLayout,
  parseUserPreferences,
  sidebarLayoutSchema,
  userPreferencesRequestSchema,
  userPreferencesSchema,
  type ProfileResponse,
  type ProfileUpdateRequest,
  type ProfileWatchlistItem,
  type SidebarLayout,
  type UpcomingScope,
  type UserPreferences,
  type UserPreferencesRequest,
} from './schemas/profile';
export {
  DARK_PALETTE,
  DEFAULT_THEME_MODE,
  LIGHT_PALETTE,
  THEME_MODES,
  THEME_MODE_STORAGE_KEY,
  paletteFor,
  resolveThemeMode,
  type ThemeMode,
  type ThemeVariant,
  type ThemePalette,
} from './theme/palette';
export { contrastRatio, readableOn, relativeLuminance } from './theme/color-math';
export {
  INSTANCE_COLORS,
  INSTANCE_COLOR_IDS,
  INSTANCE_PALETTE,
  PLEX_SIGN_IN_BUTTON,
  SERVICE_COLORS,
  instanceColor,
  isInstanceColorId,
  type InstanceColorId,
  serviceColor,
} from './theme/service-colors';
export {
  SERVICES,
  SERVICE_FAMILIES,
  SERVICE_IDS,
  isServiceId,
  type ServiceFamily,
  type ServiceId,
} from './constants/services';
export {
  ACCESS_LEVELS,
  accessLevelsFor,
  pagesAccessLevel,
  ownSeerrRequestsOnly,
  hasAccess,
  personalOnMediaServer,
  managedUserSchema,
  parsePermissionKey,
  permissionKey,
  userCreateRequestSchema,
  userListResponseSchema,
  userPermissionsSchema,
  userUpdateRequestSchema,
  type AccessLevel,
  type AccessSubject,
  type ManagedUser,
  type UserCreateRequest,
  type UserListResponse,
  type UserPermissions,
  type UserUpdateRequest,
} from './schemas/users';
export {
  DIAGNOSIS_CATEGORIES,
  INSTANCE_TYPES,
  INTERNAL_FEATURES,
  SECRET_FIELD_KEYS,
  SERVICE_FIELD_KEYS,
  SERVICE_OPTION_KEYS,
  SERVICE_SETTINGS,
  SERVICE_TEST_WARNINGS,
  SETTINGS_SERVICE_GROUPS,
  isInstanceType,
  isKeylessService,
  isSecretField,
  type DiagnosisCategory,
  type FlatServiceId,
  type InstanceType,
  type InternalFeature,
  type SecretFieldKey,
  type ServiceFieldKey,
  type ServiceFieldSpec,
  type ServiceOptionKey,
  type ServiceTestWarning,
  type ServiceSettingsSpec,
} from './constants/service-settings';
export {
  flatServiceIdSchema,
  flatServiceStateSchema,
  instanceCreateRequestSchema,
  instanceListResponseSchema,
  instanceTestResponseSchema,
  instanceTypeSchema,
  instanceUpdateRequestSchema,
  instanceMenuRequestSchema,
  instanceColorIdSchema,
  okResponseSchema,
  serviceIdSchema,
  serviceInstanceSchema,
  servicePatchSchema,
  serviceTestRequestSchema,
  serviceTestResponseSchema,
  settingsResponseSchema,
  settingsSaveRequestSchema,
  sidebarVisibilityIdSchema,
  type FlatServiceState,
  type InstanceCreateRequest,
  type InstanceListResponse,
  type InstanceTestResponse,
  type InstanceUpdateRequest,
  type ServiceInstance,
  type ServicePatch,
  type ServiceTestRequest,
  type ServiceTestResponse,
  type SettingsResponse,
  type SettingsSaveRequest,
} from './schemas/settings';
export {
  DASHBOARD_SECTIONS,
  DISPLAY_OPTIONS,
  DISPLAY_OPTION_KEYS,
  LANGUAGES_SECTION_METADATA,
  PROWLARR_UI_LANGUAGES,
  SEERR_UI_LANGUAGES,
  dashboardSectionLabelKey,
  defaultDisplayValues,
  displayOptionLabelKey,
  isDashboardSection,
  isDisplayOptionKey,
  type DashboardSection,
  type DisplayOptionKey,
  type DisplayOptionSpec,
  type DisplayOptionType,
  type DisplayValues,
} from './constants/display';
export {
  arrLanguagesSchema,
  dashboardLayoutRequestSchema,
  dashboardLayoutSchema,
  dashboardSectionSchema,
  displayPatchSchema,
  displayValuesSchema,
  languagesResponseSchema,
  languagesSaveRequestSchema,
  languagesSaveResponseSchema,
  type DashboardLayout,
  type DashboardLayoutRequest,
  type LanguagesResponse,
  type LanguagesSaveRequest,
  type LanguagesSaveResponse,
} from './schemas/preferences';
export {
  addDays,
  dayInZone,
  formatDate,
  formatDateTime,
  formatDayTime,
  formatTime,
  hourInZone,
  type DateTimePreferences,
} from './format/datetime';
export {
  BYTE_UNITS,
  byteUnits,
  formatBytes,
  formatSpeed,
  gigabytesToBytes,
  sizeParts,
} from './format/bytes';
export {
  EXPORT_FORMAT_KEY,
  EXPORT_VERSION,
  IMPORT_MAX_BYTES,
  exportCountsSchema,
  importResultSchema,
  type ExportCounts,
  type ImportResult,
} from './schemas/backup';
export {
  movieFileSummarySchema,
  movieMediaInfoSchema,
  movieQueueItemSchema,
  movieSchema,
  type Movie,
  type MovieFileSummary,
  type MovieMediaInfo,
  type MovieQueueItem,
} from './schemas/movies';
export {
  APPLY_TAGS_MODES,
  DEFAULT_LIBRARY_PER_PAGE,
  DEFAULT_MOVIE_LIBRARY_QUERY,
  LIBRARY_PER_PAGE,
  MINIMUM_AVAILABILITIES,
  MOVIE_LIBRARY_SORTS,
  MOVIE_LIBRARY_STATUSES,
  arrCommandStatusSchema,
  arrConfigResponseSchema,
  arrTagSchema,
  commandStartedResponseSchema,
  filteredIdsResponseSchema,
  hasActiveLibraryFilter,
  isLibraryPerPage,
  languageFilterStateSchema,
  missingLanguageParams,
  parseMissingLanguage,
  type LanguageFilterState,
  libraryFilterCount,
  libraryWarningSchema,
  libraryWarningsResponseSchema,
  movieIdsRequestSchema,
  movieLibraryItemSchema,
  movieLibraryQueryParams,
  movieLibraryQuerySchema,
  movieLibraryResponseSchema,
  moviesBulkDeleteRequestSchema,
  moviesBulkEditRequestSchema,
  parseMovieLibraryQuery,
  qualityProfileSummarySchema,
  rootFolderSummarySchema,
  libraryInfoSchema,
  type LibraryInfo,
  libraryCountsSchema,
  type LibraryCounts,
  withoutPagination,
  type ApplyTagsMode,
  type ArrCommandStatus,
  type ArrConfigResponse,
  type ArrTag,
  type CommandStartedResponse,
  type FilteredIdsResponse,
  type LibraryWarning,
  type LibraryWarningsResponse,
  type MovieIdsRequest,
  type MovieLibraryItem,
  type MovieLibraryQuery,
  type MovieLibraryResponse,
  type MovieLibrarySort,
  type MovieLibraryStatus,
  type MoviesBulkDeleteRequest,
  type MoviesBulkEditRequest,
  type QualityProfileSummary,
  type RootFolderSummary,
} from './schemas/movie-library';
export * from './constants/track-languages';
// Fiche film et pages Radarr (P2.4 à P2.7) : modules exportés en entier.
export * from './schemas/movie-detail';
export * from './schemas/arr-lists';
export * from './schemas/radarr-pages';
export * from './schemas/query-params';
export * from './schemas/series';
export * from './schemas/music';
export * from './schemas/books';
export * from './schemas/series-library';
export * from './schemas/series-detail';
export * from './schemas/sonarr-pages';
export * from './schemas/manual-import';
export * from './schemas/arr-admin';
export * from './schemas/prowlarr';
export * from './schemas/bazarr';
export * from './schemas/torrents';
export * from './schemas/usenet';
export * from './schemas/activity';
export * from './schemas/activity-hub';
export * from './schemas/tracearr-watch';
export * from './schemas/watch-progress';
export * from './schemas/watched';
export * from './schemas/seerr';
export * from './schemas/discover';
export * from './schemas/calendar';
export * from './schemas/search';
export * from './schemas/dashboard';
export * from './schemas/home-layout';
export * from './schemas/glances';
export * from './schemas/gpu';
export * from './schemas/book-groups';
export * from './schemas/bookorbit';
export * from './schemas/audiobookshelf';
export * from './schemas/audiobookshelf-mine';
export * from './schemas/bookorbit-requests';
export * from './schemas/bookorbit-stats';
export * from './schemas/bookorbit-mine';
export * from './schemas/bookorbit-discover';
export * from './schemas/audible';
export * from './schemas/anime-season';
export * from './schemas/audiobooks';
export * from './schemas/host';
export * from './schemas/logs';
export * from './schemas/audit';
export * from './schemas/tasks';
export * from './schemas/notifications';
export * from './schemas/notification-reach';
export * from './schemas/web-push';
export * from './schemas/media-imports';
export * from './schemas/monitoring';
export * from './schemas/storage-forecast';
export * from './schemas/weekly-digest';
export * from './constants/service-releases';
export * from './schemas/app-update';
export * from './schemas/github-releases';
export * from './schemas/stalled';
export * from './schemas/cleanup';
export * from './schemas/orphans';
export * from './schemas/plex-languages';
export * from './schemas/playback-alerts';
export * from './schemas/auto-import';
export * from './schemas/truenas';
export * from './schemas/plex-auth';
export * from './schemas/media-auth';
export * from './schemas/oidc';
export * from './schemas/seerr-request';
