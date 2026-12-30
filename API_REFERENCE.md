# API Reference

Every export, grouped by import path. This file is updated each time `npm run document` is run, and with each release.

## @dpuse/dpuse-shared

### General

#### Types

- **`BaseConfig`** (inferred from `baseConfigSchema`)

### Component

#### Functions

- **`getComponentStatus`**`(id: string, localeId?: LocaleId)`

#### Schemas

- **`componentInstanceConfigSchema`**

#### Types

- **`Component`**
- **`ComponentBaseConfig`** (inferred from `componentBaseConfigSchema`, extends `BaseConfig`)
- **`ComponentInstanceConfig`** (inferred from `componentInstanceConfigSchema`, extends `ComponentBaseConfig`)
- **`ComponentReferenceConfig`** (inferred from `componentReferenceConfigSchema`, extends `ComponentBaseConfig`)

### Component › Connection

#### Types

- **`AccountConnectionConfig`**
- **`ConnectionConfig`** (extends `ComponentInstanceConfig`)
- **`ConnectionDescriptionConfig`**
- **`ConnectionNodeConfig`** (extends `LocalisedConfig<BaseConfig>`)
- **`ObjectColumnConfig`**

### Component › Context

#### Types

- **`ContextConfig`** (extends `ComponentInstanceConfig`)

### Component › Context › Model

#### Types

- **`ContextModelConfig`** (extends `ComponentInstanceConfig`)

### Component › Context › Model › Dimension

#### Types

- **`ContextModelDimensionConfig`** (extends `ComponentInstanceConfig`)

### Component › Context › Model › Dimension › Hierarchy

#### Types

- **`ContextModelDimensionHierarchyConfig`** (extends `ComponentInstanceConfig`)
- **`ContextModelDimensionHierarchyLevelConfig`**
- **`ContextModelDimensionHierarchyNodeConfig`**

### Component › Context › Model › Entity

#### Types

- **`ContextModelEntityConfig`** (extends `ComponentInstanceConfig`)

### Component › Context › Model › Entity › Data Item

#### Types

- **`ContextModelEntityDataItemConfig`** (extends `Omit<BaseConfig, 'description'>`)

### Component › Context › Model › Entity › Event

#### Types

- **`ContextModelEntityEventConfig`**
- **`ContextModelEntityEventsConfig`**

### Component › Context › Model › Entity › Primary Measure

#### Types

- **`ContextModelEntityPrimaryMeasureConfig`** (extends `Omit<BaseConfig, 'description'>`)
- **`ContextModelEntityPrimaryMeasuresConfig`**

### Component › Context › Model › Secondary Measure

#### Types

- **`ContextModelSecondaryMeasureConfig`** (extends `ComponentInstanceConfig`)

### Component › Data View

#### Functions

- **`constructOtherValueDelimiterId`**`(texts: string[])`
- **`getValueDelimiterCharacter`**`(valueDelimiterId: ValueDelimiterId)`
- **`isOtherValueDelimiterId`**`(valueDelimiterId: ValueDelimiterId)`
- **`listValueDelimiterCharacters`**`(valueDelimiterId: ValueDelimiterId)`

#### Constants

- **`DATA_FORMAT_CONFIGS`**`: readonly [{ readonly id: "arrow"; readonly isStructured: false; readonly isTable: false; readonly isText: false; readonly supportId: "planned"; }, { readonly id: "avro"; readonly isStructured: false; readonly isTable: false; readonly isText: false; readonly supportId: "planned"; }, ... 10 more ..., { ...; }]`
- **`DATA_TYPE_CONFIGS`**`: readonly [{ readonly id: "string"; readonly defaultSubtypeId: "plain"; readonly isChoosable: true; readonly subtypeIds: readonly ["plain", "email", "url", "uuid", "ulid", "ipv4", "ipv6", "ipRange", "macAddress", ... 7 more ..., "languageCode"]; }, { ...; }, { ...; }, { ...; }, { ...; }]`
- **`DECIMAL_SEPARATOR_IDS`**`: readonly [",", "."]`
- **`DEFAULT_DELIMITED_TEXT_READING_CONFIG`**`: DelimitedTextReadingConfig`
- **`DELIMITED_TEXT_SETTING_IDS`**`: readonly ["commentCharacter", "emptyLines", "quotes", "recordDelimiter", "recordLength", "recordLimit", "relaxedQuotes", "skippedLines", "trimSpaces", "unevenRecords"]`
- **`MAX_KEPT_ISSUE_COUNT`**`: number`
- **`VALUE_DELIMITER_CONFIGS`**`: readonly [{ readonly id: ","; readonly character: ","; }, { readonly id: ";"; readonly character: ";"; }, { readonly id: "\t"; readonly character: "\t"; }, { readonly id: "|"; readonly character: "|"; }, ... 4 more ..., { ...; }]`

#### Types

- **`ColumnAuditConfig`** (extends `ColumnReadingConfig`)
- **`ColumnChoiceConfig`**
- **`ColumnChoiceConfigs`**
- **`ColumnReadingConfig`** (extends `ObjectColumnConfig`)
- **`ContentAuditConfig`**
- **`DataFormatId`**
- **`DataFormatSourceId`**
- **`DataSubtypeId`**
- **`DataTypeId`**
- **`DataViewConfig`** (extends `ComponentInstanceConfig`)
- **`DateOrderId`**
- **`DateReadingConfig`**
- **`DecimalSeparatorId`**
- **`DeclaredColumnConfig`**
- **`DeclaredReadingConfig`**
- **`DelimitedTextReadingConfig`**
- **`DelimitedTextSettingId`**
- **`EncodingSourceId`**
- **`FormatIssueId`**
- **`NumericReadingConfig`**
- **`NumericSubtypeId`**
- **`OfferedValueDelimiterId`**
- **`OtherValueDelimiterId`**
- **`ParsedRecord`**
- **`PreviewSampleConfig`**
- **`ReadingChoiceConfig`**
- **`ReadingConfig`**
- **`RecordDelimiterId`**
- **`SampleConfig`**
- **`SampleIssue`**
- **`SampleIssueSeverityId`**
- **`StringSubtypeId`**
- **`TemporalSubtypeId`**
- **`TrimSpacesId`**
- **`UnevenRecordsId`**
- **`ValueBinConfig`**
- **`ValueBinOutlierConfig`**
- **`ValueBinScaleId`**
- **`ValueDelimiterId`**
- **`ValueDistributionConfig`**

### Component › Event Query

#### Types

- **`ContextEventReference`**
- **`EventQueryConfig`** (extends `ComponentInstanceConfig`)

### Component › Module

#### Types

- **`ModuleConfig`** (inferred from `moduleConfigSchema`, extends `ComponentInstanceConfig`)

### Component › Module › Connector

#### Functions

- **`acquireWebLock`**`(name: string, options?: AcquireWebLockOptions)`
- **`addLocalFolder`**`(handle: FileSystemDirectoryHandle)`
- **`auditObjectContentWithParser`**`(input: { declaredColumnConfigs?: DeclaredColumnConfig[] | undefined; onProgress: (recordCount: number, byteCount: number) => void; options: AuditObjectContentOptions; requestWaitDuration: number; signal: AbortSignal; stream: ReadableStream<Uint8Array>; toolConfigs: ToolConfig[]; })`
- **`buildPreviewObjectResult`**`(input: { asAt: number; declaredColumnConfigs?: DeclaredColumnConfig[] | undefined; declaredReadingConfig?: DeclaredReadingConfig | undefined; filePreview: FilePreviewResult; readingChoiceConfig: ReadingChoiceConfig | undefined; // The previewer has already decoded the text with the chosen encoding. sourceWaitDuration: number; // The connector's wait for data before the preview, such as fetching the item's resource. The previewer's own fetch is added to it. startDuration: number; // The connector's time getting ready before the preview, such as loading the file previewer. The previewer's load of its decoder and loading the parsers are added to it. startedAt: number; // From 'performance.now()', before the item was fetched. toolConfigs: ToolConfig[]; })`
- **`constructConnectorCategoryConfig`**`(id: string, localeId?: LocaleId)`
- **`constructConnectorItemTypeConfig`**`(id: string, localeId?: LocaleId)`
- **`constructConnectorUsageConfig`**`(id: string, localeId?: LocaleId)`
- **`constructNodeError`**`(nodeErrorId: NodeErrorId, message: string, locator: string, options?: ErrorOptions)`
- **`constructStoreError`**`(storeErrorId: StoreErrorId, message: string, locator: string, options?: ErrorOptions)`
- **`convertStoreRecordToParsedRecord`**`(storeRecord: StoreRecord)`
- **`convertStoreValueToText`**`(storeValue: StoreValue)`
- **`countPreviewLines`**`(text: string, parsedRecords: ParsedRecord[], isComplete: boolean, commentCharacter?: string)`
- **`determineConnectorUsageId`**`(actionNames: ConnectorActionName[])`
- **`fetchObjectContentStream`**`(url: string, options: FetchObjectContentStreamOptions)`
- **`findLocalFolder`**`(name: string)`
- **`findNodeErrorId`**`(error: unknown)`
- **`findStoreErrorId`**`(error: unknown)`
- **`getConnectorActionsTable`**`(supported: ConnectorActionName[])`
- **`indexObjectStructureWithParser`**`(input: { onProgress: (byteCount: number) => void; options: IndexObjectStructureOptions; signal: AbortSignal; stream: ReadableStream<Uint8Array>; toolConfigs: ToolConfig[]; })`
- **`isLocalFolderAccessSupported`**`()`
- **`listLocalFolders`**`()`
- **`listObjectStructureEntriesWithParser`**`(input: { options: ListObjectStructureEntriesOptions; signal: AbortSignal; stream: ReadableStream<Uint8Array>; toolConfigs: ToolConfig[]; })`
- **`parseSampleRecords`**`(input: { isComplete: boolean; sampleConfig: ParseSampleRecordsOptions['sampleConfig']; toolConfigs: ToolConfig[]; })`
- **`pickLocalFolder`**`()`
- **`queryLocalFolderAccess`**`(handle: FileSystemDirectoryHandle)`
- **`removeLocalFolder`**`(name: string)`
- **`requestLocalFolderAccess`**`(handle: FileSystemDirectoryHandle)`
- **`resolveStorePath`**`(path: string)`
- **`retrieveRecordsWithParser`**`(input: { options: RetrieveRecordsOptions; requestWaitDuration: number; signal: AbortSignal; stream: ReadableStream<Uint8Array>; toolConfigs: ToolConfig[]; })`

#### Schemas

- **`connectorConfigSchema`**

#### Types

- **`AcquireWebLockOptions`**
- **`AuditObjectContentOptions`** (extends `EngineConnectorActionOptions`)
- **`AuditObjectContentResult`**
- **`ClassifyPreviewValuesOptions`** (extends `EngineConnectorActionOptions`)
- **`CloseStoreOptions`**
- **`ColumnAuditor`**
- **`ConnectorActionName`** (inferred from `connectorActionNameSchema`)
- **`ConnectorConfig`** (inferred from `connectorConfigSchema`, extends `ModuleConfig`)
- **`ConnectorConstructor`**
- **`ConnectorInterface`**
- **`ConnectorItemTypeId`** (inferred from `connectorItemTypeIdSchema`)
- **`ConnectorUsageId`** (inferred from `connectorUsageIdSchema`)
- **`ConnectorUtilities`**
- **`ConvertedColumnsChunk`** (extends `ConvertedRecordsChunk`)
- **`CreateFolderOptions`** (extends `EngineConnectorActionOptions`)
- **`CreateObjectOptions`** (extends `EngineConnectorActionOptions`)
- **`DescribeConnectionOptions`**
- **`DropFolderOptions`** (extends `EngineConnectorActionOptions`)
- **`DropObjectOptions`** (extends `EngineConnectorActionOptions`)
- **`EngineLoadObjectRecordsOptions`** (extends `LoadObjectRecordsOptions`)
- **`EngineLoadObjectRecordsResult`** (extends `LoadObjectRecordsResult`)
- **`EngineWriteObjectContentOptions`** (extends `WriteObjectContentOptions`)
- **`FetchObjectContentStreamOptions`**
- **`FindObjectOptions`** (extends `EngineConnectorActionOptions`)
- **`FindObjectResult`**
- **`GetInfoOptions`** (extends `EngineConnectorActionOptions`)
- **`GetInfoResult`**
- **`GetObjectOptions`** (extends `EngineConnectorActionOptions`)
- **`GetObjectResult`**
- **`GetReadableStreamOptions`** (extends `EngineConnectorActionOptions`)
- **`GetRecordOptions`** (extends `EngineConnectorActionOptions`)
- **`GetRecordResult`**
- **`IndexObjectStructureOptions`** (extends `EngineConnectorActionOptions`)
- **`InferenceSummary`**
- **`ListNodesOptions`** (extends `EngineConnectorActionOptions`)
- **`ListNodesResult`**
- **`ListObjectStructureEntriesOptions`** (extends `EngineConnectorActionOptions`)
- **`LoadObjectRecordsOptions`** (extends `EngineConnectorActionOptions`)
- **`LoadObjectRecordsResult`**
- **`LoadTiming`**
- **`LocalFolder`**
- **`LocalFolderAccess`**
- **`NodeErrorId`**
- **`OpenStoreOptions`** (extends `EngineConnectorActionOptions`)
- **`OpenStoreResult`**
- **`ParsedRecordsChunk`**
- **`ParseSampleRecordsOptions`** (extends `EngineConnectorActionOptions`)
- **`PreviewLineCounts`**
- **`PreviewObjectOptions`** (extends `EngineConnectorActionOptions`)
- **`PreviewObjectResult`**
- **`PreviewValueStateId`**
- **`QueryAggregate`**
- **`QueryAggregateFunctionId`**
- **`QueryFilter`**
- **`QueryFilterOperatorId`**
- **`QueryRecordsOptions`** (extends `EngineConnectorActionOptions`)
- **`QueryRecordsResult`**
- **`QuerySort`**
- **`RecordKey`**
- **`RecordRetrievalTypeId`**
- **`RecountPreviewColumnsOptions`** (extends `EngineConnectorActionOptions`)
- **`RemoveRecordsOptions`** (extends `EngineConnectorActionOptions`)
- **`RenameNodeOptions`** (extends `EngineConnectorActionOptions`)
- **`RenameNodeResult`**
- **`RetrieveRecordsChunk`**
- **`RetrieveRecordsOptions`** (extends `EngineConnectorActionOptions`)
- **`RetrieveRecordsSummary`**
- **`RetrieveRecordsTypedColumns`**
- **`StoreChunk`**
- **`StoreChunkLayoutId`**
- **`StoreColumn`**
- **`StoreColumnChunk`**
- **`StoreErrorId`**
- **`StorePackedNumberColumn`**
- **`StoreRecord`**
- **`StoreStateId`**
- **`StoreValue`**
- **`UpsertRecordsOptions`** (extends `EngineConnectorActionOptions`)
- **`WriteObjectContentOptions`** (extends `EngineConnectorActionOptions`)

### Component › Module › Cookbook

#### Schemas

- **`cookbookConfigSchema`**

#### Types

- **`CookbookConfig`** (inferred from `cookbookConfigSchema`, extends `ModuleConfig`)
- **`CookbookInterface`** (extends `Component`)

### Component › Module › Engine

#### Functions

- **`resolveRequestSignal`**`(options: Pick<EngineConnectorActionOptions, 'signal'>)`

#### Types

- **`EngineAuthActionOptions`**
- **`EngineCallbackData`**
- **`EngineConfig`** (extends `ModuleConfig`)
- **`EngineConnectorActionOptions`**
- **`EngineContextActionOptions`**
- **`EngineInitialiseOptions`**
- **`EngineRuntime`**
- **`EngineWorker`**

### Component › Module › Presenter

#### Functions

- **`loadPresenter`**`(presenterConfig: PresenterConfig, toolConfigs: ToolConfig[], colorModeId: string, sanitizeHTML: (html: string) => string)`

#### Schemas

- **`presenterConfigSchema`**

#### Types

- **`PresenterActionName`** (inferred from `presenterActionNameSchema`)
- **`PresenterConfig`** (inferred from `presenterConfigSchema`, extends `ModuleConfig`)
- **`PresenterInterface`** (extends `Component`)

### Component › Module › Tool

#### Functions

- **`canParserUseSetting`**`(parserConfig: ParserConfig | undefined, settingId: DelimitedTextSettingId)`
- **`constructIssueCollector`**`()`
- **`constructTextDecoder`**`(encodingId: string, toolConfigs: ToolConfig[])`
- **`countReplacementCharacters`**`(text: string)`
- **`findValueDelimiterIssue`**`(parserConfig: ParserConfig | undefined, delimiters: string[])`
- **`isCharacterTooLong`**`(parserConfig: ParserConfig | undefined, character: string)`
- **`listParserToolConfigs`**`(toolConfigs: ToolConfig[], dataFormatId: DataFormatId)`
- **`loadReaderShared`**`(toolConfigs: ToolConfig[])`
- **`loadTool`**`(toolConfigs: ToolConfig[], toolId: string)`
- **`parseDelimitedPreview`**`(bytes: Uint8Array, options: ParsePreviewOptions, decoder: TextDecoderLike, parseWithDelimiter: ParsePreviewWithDelimiter)`
    > Reads delimited text for a preview: detects its record delimiter, and which of the candidate value delimiters splits it best. The value delimiter is undefined when the text is not delimited: the best one found does not split most records into the same number of values, more than one, as a table's rows would be. The records parsed with it are still returned, so the text can be shown as a table if the user chooses. A delimiter whose parse has issues is only used when every delimiter's does, because a wrong delimiter can itself cause a quote error. Then the one with the fewest issues is used, the first on a tie, and its issues are returned, so the user learns why the text cannot be read. The bytes are decoded once, with a decoder the parser builds as its 'parseStream' does, both to find the record delimiter and for a parser that reads text.
- **`resolveDelimitedTextReadingConfig`**`(parserConfig: ParserConfig | undefined, readingConfig: DelimitedTextReadingConfig)`
- **`resolveParserToolConfig`**`(toolConfigs: ToolConfig[], dataFormatId: DataFormatId, parserId?: string)`

#### Constants

- **`TOOL_NAME_PREFIX`**`: string`

#### Schemas

- **`toolConfigSchema`**

#### Types

- **`ArrowColumn`**
- **`ArrowTypeId`**
- **`AuditStreamOptions`** (extends `ParseStreamOptions`)
- **`BarChartData`**
- **`BarChartSeries`**
- **`BarChartVisualiserInterface`**
- **`BuildStructureIndexOptions`**
- **`CartesianChartOptions`**
- **`CartesianChartVisualiserInterface`**
- **`ChordDiagramData`**
- **`ChordDiagramLink`**
- **`ChordDiagramNode`**
- **`ChordDiagramOptions`**
- **`ChordDiagramVisualiserInterface`**
- **`CompleteStreamAuditOptions`**
- **`ConvertedColumn`**
- **`ConvertedRecordsChunk`**
- **`ConvertStreamOptions`** (extends `ParseStreamOptions`)
- **`DecoderInterface`**
- **`DelimitedPreview`**
- **`ErdDiagramData`**
- **`ErdDiagramEdge`**
- **`ErdDiagramNode`**
- **`ErdDiagramNodeStyle`**
- **`ErdDiagramNodeTypeId`**
- **`ErdDiagramOptions`**
- **`ErdDiagramVisualiserInterface`**
- **`FilePreviewerInterface`**
- **`FilePreviewResult`**
- **`HighlightingMarkdownParserInterface`** (extends `MarkdownParserInterface`)
- **`InteractiveNetworkDiagramView`** (extends `VisualiserView`)
- **`ListStructureEntriesOptions`**
- **`ListStructureEntriesResult`**
- **`MarkdownParserInterface`**
- **`MarkdownRenderOptions`**
- **`NetworkDiagramActionNodeColors`**
- **`NetworkDiagramBadgeId`**
- **`NetworkDiagramData`**
- **`NetworkDiagramFitAlignmentId`**
- **`NetworkDiagramLabelPlacementId`**
- **`NetworkDiagramLink`**
- **`NetworkDiagramNode`**
- **`NetworkDiagramOptions`**
- **`NetworkDiagramVisualiserInterface`**
- **`NetworkTopologyData`**
- **`NetworkTopologyLink`**
- **`NetworkTopologyNode`**
- **`NetworkTopologyNodeTypeId`**
- **`NetworkTopologyOptions`**
- **`NetworkTopologyPosition`**
- **`NetworkTopologyStatusId`**
- **`NetworkTopologyVisualiserInterface`**
- **`ParsePreviewOptions`**
- **`ParsePreviewResult`**
- **`ParsePreviewWithDelimiter`**
- **`ParserConfig`** (inferred from `parserConfigSchema`)
- **`ParserInterface`**
- **`ParseStreamOptions`**
- **`ParseStreamSummary`** (extends `RetrieveRecordsSummary`)
- **`PeriodFlowBoundariesChartVisualiserInterface`**
- **`PolarChartOptions`**
- **`PolarChartVisualiserInterface`**
- **`RangeChartOptions`**
- **`RangeChartVisualiserInterface`**
- **`ReaderSharedInterface`**
- **`RenderVisual`**
- **`ReversibleMarkdownParserInterface`** (extends `MarkdownParserInterface`)
- **`SankeyDiagramData`**
- **`SankeyDiagramLink`**
- **`SankeyDiagramNode`**
- **`SankeyDiagramOptions`**
- **`SankeyDiagramVisualiserInterface`**
- **`StreamAudit`**
- **`StreamAuditColumn`** (extends `Partial<Omit<ColumnAuditConfig, 'hasMissingValues' | 'label' | 'leadingInferenceCounts'>>`)
- **`StreamAuditor`**
- **`StreamAuditResult`**
- **`StructureCheckpoint`**
- **`StructureContainerKindId`**
- **`StructuredParserInterface`** (extends `ParserInterface`)
- **`StructureEntry`**
- **`StructureIndex`**
- **`StructureKindId`**
- **`StructureLocator`**
- **`StructureNode`**
- **`StructurePath`**
- **`TextDecoderLike`**
- **`ThemedVisualiserInterface`**
- **`ToolConfig`** (inferred from `toolConfigSchema`, extends `ModuleConfig`)
- **`TreeDiagramNode`**
- **`TreeDiagramNodeRoleId`**
- **`TreeDiagramOptions`**
- **`TreeDiagramVisualiserInterface`**
- **`ValueDelimiterIssue`**
- **`VendorOptionsVisualiserInterface`**
- **`VisualiserColorModeId`**
- **`VisualiserView`** (extends `PresentationView`)

### Component › Presentation

#### Types

- **`PresentationCartesianTypeId`**
- **`PresentationCategoryId`**
- **`PresentationConfig`** (extends `ComponentInstanceConfig`)
- **`PresentationPolarTypeId`**
- **`PresentationRangeTypeId`**
- **`PresentationView`**
- **`PresentationVisualCartesianChartViewConfig`** (extends `PresentationVisualViewConfig`)
- **`PresentationVisualConfig`**
- **`PresentationVisualContentConfig`**
- **`PresentationVisualPeriodFlowBoundariesChartViewConfig`** (extends `PresentationVisualViewConfig`)
- **`PresentationVisualPolarChartViewConfig`** (extends `PresentationVisualViewConfig`)
- **`PresentationVisualRangeChartViewConfig`** (extends `PresentationVisualViewConfig`)
- **`PresentationVisualViewConfig`**

### Encoding

#### Functions

- **`getEncodingTypeConfigs`**`(localeId?: LocaleId)`
- **`isEncodingTypeId`**`(value: string)`
- **`resolveDecoderId`**`(encodingId: string)`

#### Constants

- **`ENCODING_GROUP_CONFIG_MAP`**`: Record<EncodingGroupId, EncodingGroupConfig>`
- **`ENCODING_TYPE_CONFIG_MAP`**`: Record<EncodingTypeId, EncodingTypeConfig>`

#### Types

- **`EncodingDetectionConfig`**
- **`EncodingTypeConfigLocalised`**

### Errors

#### Functions

- **`buildFetchError`**`(response: { status: number; statusText: string; text: () => Promise<string> }, message: string, locator: string)`
- **`concatenateSerialisedErrorMessages`**`(serialisedErrors: SerialisedError[])`
- **`ignoreErrors`**`(action: () => void)`
- **`normalizeToError`**`(value: unknown)`
- **`serialiseError`**`(error?: unknown)`
- **`unserialiseError`**`(serialisedErrors: SerialisedError[])`

#### Classes

- **`APIError`** (extends `DPUseError`)
- **`AppError`** (extends `DPUseError`)
- **`ConnectorError`** (extends `DPUseError`)
- **`EngineError`** (extends `DPUseError`)
- **`FetchError`** (extends `DPUseError`)

#### Types

- **`DPUseErrorOptions`** (extends `ErrorOptions`)
- **`SerialisedError`**

### Knowledge Base

#### Constants

- **`KNOWLEDGE_BASE_SEARCH_INDEX_OPTIONS`**`: KnowledgeBaseSearchIndexOptions`

### Locale

#### Functions

- **`createLabelMap`**`(labels: Record<string, string>)`
- **`localiseConfig`**`(config: T, localeId: LocaleId)`
- **`localiseConfigs`**`(configs: T[], localeId: LocaleId, isResultSorted?: boolean)`
- **`localiseReference`**`(reference: T, localeId: LocaleId)`
- **`resolveLabel`**`(labels: LocaleLabelMap, localeId: string, fallbackLocaleId?: LocaleId)`
- **`resolveLocaleText`**`(text: LocaleLabel | undefined, localeId: LocaleId)`

#### Constants

- **`COUNTRY_CODE_PAIRS`**`: [alpha2Code: string, alpha3Code: string][]`
- **`DEFAULT_LOCALE_ID`**`: LocaleId`
- **`SUPPORTED_LANGUAGES`**`: { id: LocaleId; flag: FlagId; label: string }[]`

#### Types

- **`LocaleDescription`**
- **`LocaleId`**
- **`LocaleLabel`**
- **`LocaleLabelMap`**
- **`LocalisedConfig`**
- **`LocalisedReference`**

### Utilities

#### Functions

- **`convertODataTypeIdToUsageTypeId`**`(oDataTypeId: string)`
- **`extractExtensionFromPath`**`(itemPath: string)`
- **`extractPathWithoutExtension`**`(itemPath: string)`
- **`formatNumberAsDecimalNumber`**`(number?: number, decimalPlaces?: number, minimumFractionDigits?: number, locale?: string)`
- **`formatNumberAsDuration`**`(number?: number, stopAt?: DurationUnit, locale?: string)`
- **`formatNumberAsSize`**`(number?: number, decimalPlaces?: number, locale?: string)`
- **`formatNumberAsStorageSize`**`(number?: number, decimalPlaces?: number, locale?: string)`
- **`formatNumberAsStorageSizeParts`**`(number?: number, decimalPlaces?: number, locale?: string)`
- **`formatNumberAsWholeNumber`**`(number?: number, locale?: string)`
- **`hasMimeTypeForExtension`**`(extension?: string)`
- **`lookupMimeTypeForExtension`**`(extension?: string)`

#### Types

- **`DurationUnit`**
- **`StorageSizeParts`**
- **`UsageTypeId`**
