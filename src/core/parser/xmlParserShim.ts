import { DOMParser as XmldomParser, XMLSerializer as XmldomSerializer } from '@xmldom/xmldom';

/**
 * Universal XML Parser and Serializer shim.
 * Uses native browser DOMParser/XMLSerializer in Window context for max performance,
 * and falls back to W3C-compliant @xmldom/xmldom in Web Worker contexts where
 * DOMParser is not exposed in WorkerGlobalScope.
 */
export const SafeDOMParser: typeof DOMParser =
  typeof DOMParser !== 'undefined'
    ? DOMParser
    : (XmldomParser as unknown as typeof DOMParser);

export const SafeXMLSerializer: typeof XMLSerializer =
  typeof XMLSerializer !== 'undefined'
    ? XMLSerializer
    : (XmldomSerializer as unknown as typeof XMLSerializer);
