// 天气数据接口预留：后续接入具体天气 API 时只替换本模块。
export async function loadCurrentWeather() {
  return {
    available: false,
    text: "天气待接入",
    temperature: null,
    description: "",
  };
}
