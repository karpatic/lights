#pragma once
#include "Arduino.h"
using esp_now_send_status_t=int;using esp_err_t=int;
constexpr int ESP_OK=0;
struct esp_now_peer_info_t{uint8_t peer_addr[6];};
inline bool esp_now_is_peer_exist(uint8_t*){return false;}inline int esp_now_add_peer(esp_now_peer_info_t*){return 0;}inline int esp_now_send(uint8_t*,uint8_t*,size_t){return 0;}
