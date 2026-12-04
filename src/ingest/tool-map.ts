import type { ToolFamily } from '../report/types.js';

export const TOOL_MAP_VERSION = '1.0.0';

const names: Record<Exclude<ToolFamily, 'integrate' | 'other'>, string[]> = {
  investigate: [
    'read', 'read_file', 'read_many_files', 'view', 'view_file', 'glob', 'grep', 'list', 'list_files',
    'list_directory', 'search_files', 'search_file_content', 'grep_search', 'lsp', 'list_code_definition_names', 'rg', 'ls', 'find',
  ],
  modify: [
    'edit', 'write', 'multiedit', 'multi_edit', 'apply_patch', 'patch', 'replace', 'edit_file', 'write_file',
    'write_to_file', 'replace_in_file', 'apply_diff', 'str_replace', 'insert_content', 'search_and_replace', 'notebookedit',
  ],
  execute: [
    'bash', 'shell', 'terminal', 'shell_command', 'exec_command', 'run_shell_command',
    'run_command', 'execute_command', 'command_execution', 'powershell', 'write_stdin',
  ],
  delegate: ['agent', 'task', 'subagent', 'spawn_agent', 'new_task', 'delegate_task', 'run_subagent'],
  research: ['websearch', 'web_search', 'google_web_search', 'webfetch', 'web_fetch', 'fetch_url', 'browser_action'],
  plan: ['todowrite', 'todo_write', 'todoread', 'todo_read', 'plan', 'update_plan', 'update_todo_list', 'write_todos', 'enterplanmode', 'exitplanmode'],
};

const families = new Map(Object.entries(names).flatMap(([family, tools]) => tools.map(tool => [tool, family as ToolFamily])));

export function mapToolName(name: unknown): { toolFamily: ToolFamily; isSubagentSpawn: boolean } {
  const tool = typeof name === 'string' ? name.toLowerCase() : '';
  const toolFamily = families.get(tool) ?? (/^mcp(?:__|[.:_-])/.test(tool) ? 'integrate' : 'other');
  return { toolFamily, isSubagentSpawn: toolFamily === 'delegate' };
}
