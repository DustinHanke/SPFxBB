import type {SchemaReport} from './schema';
export const releaseVersion='4.0.0';
// Allowlist structural fields only. No site URL, identity, messages, credentials, raw errors or file paths.
export function installReport(report:SchemaReport,mode:'demo'|'sharepoint'){
 return {release:releaseVersion,mode,checkedAt:new Date().toISOString(),schema:report.version,ok:report.ok,requestProtection:report.enabled.slice(),issues:report.issues.map(x=>({list:x.list,field:x.field,code:x.code,severity:x.severity})),stores:report.probes.map(p=>({name:p.name,readable:!!p.meta,template:p.meta?.BaseTemplate,readSecurity:p.meta?.ReadSecurity,writeSecurity:p.meta?.WriteSecurity,versioning:p.meta?.EnableVersioning,fields:p.fields?.filter(f=>/^BB/.test(f.InternalName)).map(f=>({name:f.InternalName,type:f.TypeAsString,indexed:f.Indexed,unique:f.EnforceUniqueValues,required:f.Required}))}))};
}
