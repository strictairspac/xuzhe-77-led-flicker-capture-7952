/**
 * 生成稳定的本地记录 id。
 * 优先使用平台的 crypto.randomUUID；在非安全上下文（例如用局域网 IP 打开
 * 的 http 页面）中降级为随机串，保证离线机页面始终能生成场次 id。
 */
export function randomId(prefix = 'id'): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    try {
      return cryptoApi.randomUUID()
    } catch {
      /* 落到降级实现 */
    }
  }
  const rand = () => Math.random().toString(36).slice(2, 10)
  return `${prefix}-${Date.now().toString(36)}-${rand()}${rand()}`
}
