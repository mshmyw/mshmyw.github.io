// Never include the matching text in an exception or a CI log.
const checks = [
 ['脚本凭据', /ss-fly\.sh\s+-i\s+/i],
 ['连接凭据', /(?:\b(?:ss|ssr|vmess|vless|trojan):\/\/|[?&](?:subid|token|access_token|signature|password|api_key)=\S|:\/\/[^\s/]+:[^\s/]+@)/i],
 ['密钥', /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:gh[pousr]_|github_pat_|sk-|AKIA)[a-z0-9_-]{16,}/i],
 ['本机路径', /\/(?:Users|home)\/[\w.-]+\//],
 ['私有网络', /\b(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}\b/],
 ['邮箱', /[\w.+-]+@(?!example\.(?:com|org|net)\b)[\w.-]+\.[a-z]{2,}\b/i],
 ['明文凭据', /(?:password|passwd|密码|api[_-]?key|client_secret)\s*[:=：]\s*["']?[a-z0-9_+./-]{6,}/i]
]
export function checkPrivacy(text, file) {
 for (const [kind,pattern] of checks) {
  const match=pattern.exec(text)
  if(match) throw Error('请脱敏后重试：'+kind+'，'+file+' 第 '+text.slice(0,match.index).split('\n').length+' 行')
 }
}
