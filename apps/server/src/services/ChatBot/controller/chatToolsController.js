import response from '../../../utils/response.js'
import { getToolsManifest as buildToolsManifest } from '../utils/toolRegistry.js'
import { executeReadTool as runReadTool } from '../utils/readToolExecutor.js'

/**
 * Factory handler katalog dan eksekusi READ tool untuk layanan AI internal.
 */
export function createChatToolsHandlers(dependencies = {}) {
  const getToolsManifest = (req, res) =>
    response(res, 200, 'Daftar tool berhasil diambil', buildToolsManifest())

  const executeReadTool = async (req, res) => {
    const { tool, arguments: args = {}, userRole = 'staff' } = req.body
    const result = await runReadTool(tool, args, userRole, dependencies)

    return response(res, 200, 'READ tool berhasil dijalankan', {
      tool,
      result,
    })
  }

  return { getToolsManifest, executeReadTool }
}

export const { getToolsManifest, executeReadTool } = createChatToolsHandlers()
