import json
from nba_api.stats.endpoints import commonallplayers, playercareerstats

print("NBA Oyuncu listesi çekiliyor...")
# Tüm aktif ve geçmiş oyuncuları getir
all_players = commonallplayers.CommonAllPlayers(is_only_current_season=0).get_data_frames()[0]

player_data_list = []

# Test etmek veya hızlıca görmek istersen listeyi dilimleyebilirsin: all_players.head(50).iterrows()
for index, row in all_players.iterrows():
    player_id = row['PERSON_ID']
    player_name = row['DISPLAY_FIRST_LAST']
    
    try:
        # Oyuncunun kariyer istatistiklerinden oynadığı takımları çek
        career = playercareerstats.PlayerCareerStats(player_id=player_id).get_data_frames()[0]
        
        # Takım kısaltmalarını al (BOS, LAL, PHX vs.) ve 'TOT' (Takım değiştirdiği sezonlardaki toplam satırı) temizle
        teams = career['TEAM_ABBREVIATION'].unique().tolist()
        if 'TOT' in teams:
            teams.remove('TOT')
            
        # Eğer oyuncu hiç maça çıkmadıysa boş kalmasın
        if not teams:
            continue
            
        player_entry = {
            "name": player_name,
            "teams": teams
        }
        player_data_list.append(player_entry)
        print(f"Eklendi: {player_name} -> {teams}")
        
    except Exception as e:
        print(f"Hata oluştu ({player_name}): {e}")
        continue

# JSON dosyasına yaz
import os
output_dir = os.path.join(os.path.dirname(__file__), 'data')
os.makedirs(output_dir, exist_ok=True)
output_path = os.path.join(output_dir, 'players.json')
with open(output_path, 'w', encoding='utf-8') as f:
    json.dump(player_data_list, f, ensure_ascii=False, indent=2)

print(f"İşlem tamamlandı! '{output_path}' dosyası hazır.")