const NeteaseCloudMusicApi = require('NeteaseCloudMusicApi');

NeteaseCloudMusicApi.serveNcmApi({
  port: 4000,
}).then(() => {
  console.log('Netease API running on port 4000');
}).catch((err) => {
  console.error('Netease API failed to start', err);
});
