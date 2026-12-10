const groupMarker = '<!-- mqtt:group-publish -->'
const payloadMarker = /<!-- mqtt:default-payload ([^<>\r\n]{1,120}) -->/g

export function readMqttPage(content = '') {
  return {
    enabled: content.includes(groupMarker),
    payloads: [...new Set(Array.from(content.matchAll(payloadMarker), m => m[1].trim()).filter(Boolean))]
  }
}

export function writeMqttPage(content: string, enabled: boolean, values: string[]) {
  const payloads = [...new Set(values.map(v => v.trim()).filter(Boolean))]
  if (payloads.length > 6 || payloads.some(v => v.length > 120 || /[<>\r\n]|--/.test(v))) {
    throw new Error('快捷消息最多6条，每条1至120字，不能包含换行、尖括号或连续的两个短横线')
  }
  const body = content.split(groupMarker).join('').replace(payloadMarker, '')
  return (enabled ? groupMarker : '') + payloads.map(v => '<!-- mqtt:default-payload ' + v + ' -->').join('') + body
}
