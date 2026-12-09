export type BoardJsonParseResult =
  | { objects: Record<string, any>[]; error?: never }
  | { objects?: never; error: string };

/**
 * Parses a downloaded CollabSpace .json board export into a sanitized list of Fabric object payloads.
 */
export function parseBoardJsonText(rawText: string): BoardJsonParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { error: 'This file does not contain valid JSON.' };
  }

  let candidateList: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    candidateList = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const objRecord = parsed as Record<string, unknown>;
    if (Array.isArray(objRecord.objects)) {
      candidateList = objRecord.objects;
    } else if (objRecord.objects && typeof objRecord.objects === 'object') {
      candidateList = Object.values(objRecord.objects as Record<string, unknown>);
    }
  }

  if (!candidateList) {
    return {
      error: 'Unrecognized file format. Please choose a Project JSON file exported from CollabSpace.',
    };
  }

  const objects = candidateList.filter(
    (item): item is Record<string, any> =>
      Boolean(
        item &&
          typeof item === 'object' &&
          !Array.isArray(item) &&
          typeof (item as any).type === 'string' &&
          !(item as any).isGuideline &&
          !(item as any).isAnchorPoint
      )
  );

  if (objects.length === 0) {
    return { error: 'This JSON file contains no drawable diagram elements.' };
  }

  return { objects };
}

/**
 * Clones imported object payloads and assigns fresh non-colliding IDs while keeping connector links intact.
 */
export function prepareImportedObjects(
  rawObjects: Record<string, any>[],
  generateId: () => string
): Record<string, any>[] {
  const idMap = new Map<string, string>();
  const assignedIds: string[] = rawObjects.map((obj) => {
    const nextId = generateId();
    if (typeof obj.id === 'string' && obj.id) {
      idMap.set(obj.id, nextId);
    }
    return nextId;
  });

  return rawObjects.map((obj, idx) => {
    const cloned: Record<string, any> = JSON.parse(JSON.stringify(obj));
    delete cloned._isDrawingPreview;
    delete cloned.selectable;
    delete cloned.evented;
    cloned.id = assignedIds[idx];

    if (typeof cloned.fromId === 'string' && idMap.has(cloned.fromId)) {
      cloned.fromId = idMap.get(cloned.fromId);
    }
    if (typeof cloned.toId === 'string' && idMap.has(cloned.toId)) {
      cloned.toId = idMap.get(cloned.toId);
    }

    return cloned;
  });
}
