#!/usr/bin/env node
const fs = require("fs");
const path = require("path");


const baseDir = path.resolve(__dirname, "../src");
const args = process.argv.slice(2);

if (args.length < 1) {
    console.error("❌ Uso: bun run generate:event <nombre>");
    process.exit(1);
}

const name = args[0].toLowerCase();
const targetDir = path.join(baseDir, name);

["event", "listener"].forEach((folder) => {
    const dir = path.join(targetDir, folder);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        console.log(`📂 Carpeta creada: ${dir}`);
    }
});

const schemaPath = path.join(targetDir, "schemas", `${name}.schema.ts`);
if (!fs.existsSync(schemaPath)) {
    console.error(`❌ No se encontró el schema en ${schemaPath}`);
    process.exit(1);
}

const schemaContent = fs.readFileSync(schemaPath, "utf-8");

const regex = /@Prop\([^)]*\)\s*\n\s*(?:public\s+)?(\w+)(\??):\s*([^;]+)/g;
let match;
const props = [];
while ((match = regex.exec(schemaContent)) !== null) {
    props.push({
        name: match[1],
        type: match[3].trim(),
    });
}

const eventFile = path.join(targetDir, "event", `${name}.event.ts`);
const pascalName = name.charAt(0).toUpperCase() + name.slice(1);

const eventContent = `export const ${pascalName.toUpperCase()}_EVENTS = {
  SINGLE_CREATE: '${name}:single.create',
  BATCH_CREATE: '${name}:batch.create',
} as const;

export type ${pascalName}EventType = typeof ${pascalName.toUpperCase()}_EVENTS[keyof typeof ${pascalName.toUpperCase()}_EVENTS];

export class Create${pascalName}Event {
  constructor(
${props.map((p) => `    public readonly ${p.name}: ${p.type},`).join("\n")}
  ) {}
}
`;

fs.writeFileSync(eventFile, eventContent, "utf-8");
console.log(`✅ Archivo creado: ${eventFile}`);

const listenerFile = path.join(
    targetDir,
    "listener",
    `${name}.listener.ts`
);

const listenerContent = `import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ${pascalName}EventType, ${pascalName.toUpperCase()}_EVENTS, Create${pascalName}Event } from '../event/${name}.event';

@Injectable()
export class ${pascalName}Listener {
  @OnEvent(${pascalName.toUpperCase()}_EVENTS.SINGLE_CREATE)
  handleSingleCreateEvent(event: Create${pascalName}Event) {
    console.log('🔔 Single create event recibido:', event);
  }

  @OnEvent(${pascalName.toUpperCase()}_EVENTS.BATCH_CREATE)
  handleBatchCreateEvent(events: Create${pascalName}Event[]) {
    console.log('🔔 Batch create event recibido:', events);
  }
}
`;

fs.writeFileSync(listenerFile, listenerContent, "utf-8");
console.log(`✅ Archivo creado: ${listenerFile}`);
