const TYPES = {
  string: v => typeof v === 'string',
  number: v => typeof v === 'number' && Number.isFinite(v),
  integer: v => typeof v === 'number' && Number.isInteger(v),
  boolean: v => typeof v === 'boolean',
  object: v => v !== null && typeof v === 'object' && !Array.isArray(v),
  array: v => Array.isArray(v),
  null: v => v === null
};

const KNOWN_TYPES = new Set(Object.keys(TYPES));

const FORMATS = {
  uri: v => {
    try {
      return Boolean(new URL(v).protocol);
    } catch {
      return false;
    }
  },
  'uri-reference': v => {
    if (!v || /\s/.test(v)) return false;
    try {
      new URL(v, 'https://example.invalid/');
      return true;
    } catch {
      return false;
    }
  },
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  'date-time': v => !Number.isNaN(Date.parse(v))
};

export function isObject(v) {
  return TYPES.object(v);
}

function describe(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number' && Number.isInteger(v)) return 'integer';
  return typeof v;
}

function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function walk(schema, value, path, errors) {
  if (!schema || schema === true || typeof schema !== 'object') return;
  if (schema.type !== undefined) {
    const types = [].concat(schema.type);
    if (!types.some(t => TYPES[t] && TYPES[t](value))) {
      errors.push({ path, message: `must be ${types.join(' | ')} (received ${describe(value)})` });
      return;
    }
  }
  if (Array.isArray(schema.enum) && !schema.enum.some(e => same(e, value))) {
    errors.push({ path, message: `must be one of ${schema.enum.map(e => JSON.stringify(e)).join(', ')}` });
  }
  if (Object.prototype.hasOwnProperty.call(schema, 'const') && !same(schema.const, value)) {
    errors.push({ path, message: `must equal ${JSON.stringify(schema.const)}` });
  }
  if (typeof value === 'string') {
    if (Number.isInteger(schema.minLength) && value.length < schema.minLength) errors.push({ path, message: `must be at least ${schema.minLength} characters` });
    if (Number.isInteger(schema.maxLength) && value.length > schema.maxLength) errors.push({ path, message: `must be at most ${schema.maxLength} characters` });
    if (typeof schema.pattern === 'string') {
      let re = null;
      try {
        re = new RegExp(schema.pattern, 'u');
      } catch {
        re = null;
      }
      if (re && !re.test(value)) errors.push({ path, message: `must match pattern ${schema.pattern}` });
    }
    if (schema.format && FORMATS[schema.format] && !FORMATS[schema.format](value)) errors.push({ path, message: `must be a valid ${schema.format}` });
  }
  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) errors.push({ path, message: `must be >= ${schema.minimum}` });
    if (typeof schema.maximum === 'number' && value > schema.maximum) errors.push({ path, message: `must be <= ${schema.maximum}` });
    if (typeof schema.exclusiveMinimum === 'number' && value <= schema.exclusiveMinimum) errors.push({ path, message: `must be > ${schema.exclusiveMinimum}` });
    if (typeof schema.exclusiveMaximum === 'number' && value >= schema.exclusiveMaximum) errors.push({ path, message: `must be < ${schema.exclusiveMaximum}` });
  }
  if (Array.isArray(value)) {
    if (Number.isInteger(schema.minItems) && value.length < schema.minItems) errors.push({ path, message: `must contain at least ${schema.minItems} items` });
    if (Number.isInteger(schema.maxItems) && value.length > schema.maxItems) errors.push({ path, message: `must contain at most ${schema.maxItems} items` });
    if (schema.uniqueItems && new Set(value.map(v => JSON.stringify(v))).size !== value.length) errors.push({ path, message: 'must contain unique items' });
    if (schema.items && typeof schema.items === 'object') value.forEach((item, i) => walk(schema.items, item, `${path}[${i}]`, errors));
  }
  if (TYPES.object(value)) {
    const props = TYPES.object(schema.properties) ? schema.properties : {};
    for (const key of Array.isArray(schema.required) ? schema.required : []) {
      if (value[key] === undefined) errors.push({ path: `${path}.${key}`, message: 'is required' });
    }
    for (const [key, v] of Object.entries(value)) {
      if (Object.prototype.hasOwnProperty.call(props, key)) walk(props[key], v, `${path}.${key}`, errors);
      else if (schema.additionalProperties === false) errors.push({ path: `${path}.${key}`, message: 'is not an allowed property' });
      else if (TYPES.object(schema.additionalProperties)) walk(schema.additionalProperties, v, `${path}.${key}`, errors);
    }
  }
  if (Array.isArray(schema.anyOf)) {
    const ok = schema.anyOf.some(sub => {
      const nested = [];
      walk(sub, value, path, nested);
      return nested.length === 0;
    });
    if (!ok) errors.push({ path, message: 'must match at least one allowed shape' });
  }
}

export function validate(schema, value) {
  const errors = [];
  walk(schema, value, '$', errors);
  return { valid: errors.length === 0, errors };
}

export function applyDefaults(schema, value) {
  if (!schema || !TYPES.object(value) || !TYPES.object(schema.properties)) return value;
  const out = { ...value };
  for (const [key, prop] of Object.entries(schema.properties)) {
    if (out[key] === undefined && prop && Object.prototype.hasOwnProperty.call(prop, 'default')) out[key] = structuredClone(prop.default);
  }
  return out;
}

export function coerceToSchema(schema, value) {
  if (!schema || !TYPES.object(value) || !TYPES.object(schema.properties)) return value;
  const out = { ...value };
  for (const [key, prop] of Object.entries(schema.properties)) {
    const v = out[key];
    if (v === undefined || v === null || !prop) continue;
    const types = [].concat(prop.type || []);
    if ((types.includes('integer') || types.includes('number')) && typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) out[key] = Number(v);
    else if (types.includes('boolean') && typeof v === 'string' && /^(true|false)$/i.test(v)) out[key] = v.toLowerCase() === 'true';
    else if (types.includes('string') && (typeof v === 'number' || typeof v === 'boolean')) out[key] = String(v);
    else if (types.includes('string') && typeof v === 'string' && v.trim() === '' && !(schema.required || []).includes(key)) delete out[key];
  }
  return out;
}

export function inspectSchema(schema) {
  const problems = [];
  if (!TYPES.object(schema)) return ['schema is not an object'];
  if (schema.type !== 'object') problems.push('root "type" must be "object"');
  if (schema.properties !== undefined && !TYPES.object(schema.properties)) problems.push('"properties" must be an object');
  const props = TYPES.object(schema.properties) ? schema.properties : {};
  if (schema.required !== undefined) {
    if (!Array.isArray(schema.required)) problems.push('"required" must be an array');
    else {
      const missing = schema.required.filter(k => !Object.prototype.hasOwnProperty.call(props, k));
      if (missing.length) problems.push(`required keys without property definitions: ${missing.join(', ')}`);
    }
  }
  for (const [name, prop] of Object.entries(props)) {
    if (!TYPES.object(prop)) {
      problems.push(`property "${name}" is not a schema object`);
      continue;
    }
    const declared = prop.type !== undefined || Array.isArray(prop.enum) || prop.const !== undefined || Array.isArray(prop.anyOf) || Array.isArray(prop.oneOf);
    if (!declared) problems.push(`property "${name}" declares no type`);
    if (prop.type !== undefined && ![].concat(prop.type).every(t => KNOWN_TYPES.has(t))) problems.push(`property "${name}" uses an unknown type`);
    if (prop.enum !== undefined && (!Array.isArray(prop.enum) || prop.enum.length === 0)) problems.push(`property "${name}" has an invalid enum`);
  }
  return problems;
}
