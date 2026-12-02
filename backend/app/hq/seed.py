"""Building layout: the floor plan, workstations and decor of each room.

This is architectural configuration only. No agents, tasks or events are seeded:
those come exclusively from real API calls.

Floor plan (camera looks from the south-east, +x/+z):

        x=-11.5        x=0          x=11.5
 z=-20              [MEMORY VAULT]   (behind the War Room, via the side corridors)
 z=-10  [DNA LAB]   [WAR ROOM]   [BRAIN ROOM]
 z=0    [TEMPORAL]  [  OPEN   ]  [DREAM CHMB]
 z=10   [BREEDING]  [ OFFICE  ]  [  VAULT   ]  [CALENDAR]
 z=20   [YT CREATE]  [YT STUDIO]  [YT PUBLISH]  [3D ANIMATION]
                 ~~~ grand staircase down to the lower level (y=-1.8) ~~~
 z=39   [TT POSTING] [TT STUDIO]  [TT GAMES]   (open plaza between the stairs and this row)
 z=55   [RBX LAB]    [RBX STUDIO] [RBX MARKET]  (y=-3.6)
 z=71   [GMAIL OUT]  [OUTREACH MGR] [WEB STUDIO] (y=-5.4)

Corridors run along z=-5 (top), z=15 (front), z=25 (landing), z=34 (lower level)
and x=+-6 (sides, main level).
"""
from __future__ import annotations

from math import pi

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Room, RoomAsset, Workstation

H = pi / 2  # rotation: 0 = agent faces north (screen faces the camera), H = agent faces west

LAYOUT: list[dict] = [
    {
        "slug": "dna-lab", "name": "DNA Lab", "color": "#2bff88", "accent_color": "#b6ff3b",
        "purpose": "Genetic engineering of agent capabilities: splicing prompts, skills and "
                   "tools into new agent genomes and testing their mutations.",
        "x": -11.5, "z": -10, "width": 10, "depth": 9, "door_side": "s",
        "workstations": [("Sequencer 1", "desk", -2.2, 1.0, 0), ("Sequencer 2", "desk", 2.4, 2.4, 0),
                         ("Splice Bench", "desk", -2.2, 3.0, 0)],
        "assets": [
            ("helix", 2.6, -1.2, 0, 1.0, {}),
            ("lab_bench", -2.2, -3.6, 0, 1.0, {"length": 4.2}),
            ("specimen_tank", -4.2, -0.6, 0, 1.0, {}),
            ("specimen_tank", 4.2, -3.6, 0, 1.0, {}),
            ("centrifuge", 4.0, 0.9, 0, 1.0, {}),
            ("wall_screen", 0.6, -4.38, 0, 1.0, {"width": 2.4, "pattern": "dna"}),
        ],
    },
    {
        "slug": "war-room", "name": "War Room", "color": "#ff2a3d", "accent_color": "#ff7a3b",
        "purpose": "Strategy and command. Plans campaigns, allocates agents to objectives and "
                   "tracks competitive threats in real time.",
        "x": 0, "z": -10, "width": 11, "depth": 9, "door_side": "s",
        "workstations": [("Tactical W1", "console", -3.6, -1.6, -H), ("Tactical W2", "console", -3.6, 1.4, -H),
                         ("Tactical E1", "console", 3.6, -1.6, H), ("Tactical E2", "console", 3.6, 1.4, H)],
        "assets": [
            ("holo_table", 0, -0.3, 0, 1.0, {}),
            ("wall_screen", -2.6, -4.38, 0, 1.0, {"width": 3.6, "pattern": "radar"}),
            ("wall_screen", 2.6, -4.38, 0, 1.0, {"width": 3.6, "pattern": "bars"}),
        ],
    },
    {
        "slug": "brain-room", "name": "Brain Room", "color": "#00e5ff", "accent_color": "#5cf2ff",
        "purpose": "Collective intelligence core. Hosts shared memory, knowledge retrieval and "
                   "the reasoning models every agent draws on.",
        "x": 11.5, "z": -10, "width": 10, "depth": 9, "door_side": "s",
        "workstations": [("Neural Link 1", "desk", -2.8, 1.8, 0), ("Neural Link 2", "desk", 2.8, 1.8, 0),
                         ("Memory Ops", "desk", 3.0, -1.6, H)],
        "assets": [
            ("holo_brain", -0.2, -1.3, 0, 1.0, {}),
            ("server_rack", -4.3, -3.4, 0, 1.0, {}),
            ("server_rack", -4.3, -2.2, 0, 1.0, {}),
            ("server_rack", -4.3, -1.0, 0, 1.0, {}),
            ("server_rack", 3.0, -3.9, H, 1.0, {}),
            ("server_rack", 4.2, -3.9, H, 1.0, {}),
        ],
    },
    {
        "slug": "temporal-room", "name": "Temporal Room", "color": "#ff8a00", "accent_color": "#ffc04d",
        "purpose": "Scheduling and forecasting. Runs timelines, deadlines, recurring jobs and "
                   "simulates future outcomes.",
        "x": -11.5, "z": 0, "width": 10, "depth": 9, "door_side": "e",
        "workstations": [("Chrono 1", "desk", 2.4, -2.4, H), ("Chrono 2", "desk", 2.4, 2.6, H),
                         ("Forecast", "desk", -2.4, 2.8, 0)],
        "assets": [
            ("clock_rings", -1.2, -0.8, 0, 1.0, {}),
            ("hourglass", -4.0, -3.5, 0, 1.0, {}),
            ("wall_screen", 0.4, -4.38, 0, 1.0, {"width": 5.0, "pattern": "timeline"}),
        ],
    },
    {
        "slug": "dream-chamber", "name": "Dream Chamber", "color": "#a64dff", "accent_color": "#d38cff",
        "purpose": "Creative ideation. Agents brainstorm, imagine new products and generate "
                   "concepts, copy and designs.",
        "x": 11.5, "z": 0, "width": 10, "depth": 9, "door_side": "w",
        "workstations": [("Dreamer 1", "desk", 0.6, 2.8, 0), ("Dreamer 2", "desk", 3.2, 2.8, 0),
                         ("Lucid Desk", "desk", 3.4, -0.4, H)],
        "assets": [
            ("sleep_pod", -2.2, -3.3, 0, 1.0, {}),
            ("sleep_pod", 0.6, -3.3, 0, 1.0, {}),
            ("sleep_pod", 3.4, -3.3, 0, 1.0, {}),
            ("dream_orbs", -1.6, 1.0, 0, 1.0, {}),
        ],
    },
    {
        "slug": "breeding-arena", "name": "Breeding Arena", "color": "#ff3cac", "accent_color": "#ff8fd1",
        "purpose": "Evolution and evaluation. New agent variants compete head-to-head; the "
                   "strongest are promoted into the workforce.",
        "x": -11.5, "z": 10, "width": 10, "depth": 9, "door_side": "e",
        "workstations": [("Arbiter 1", "console", 3.2, -2.0, H), ("Arbiter 2", "console", 3.2, 2.6, H)],
        "assets": [
            ("arena", -1.0, -0.2, 0, 1.0, {}),
            ("incubator", -4.1, -3.5, 0, 1.0, {}),
            ("incubator", -4.1, 3.5, 0, 1.0, {}),
            ("incubator", 1.6, -3.6, 0, 1.0, {}),
        ],
    },
    {
        # slug kept as "open-office" so existing seats, agents and links keep working
        "slug": "open-office", "name": "The Boardroom", "color": "#18c8ff", "accent_color": "#3a6bff",
        "purpose": "Cody's boardroom: manager meetings, strategy and money decisions at the board "
                   "table, with team desks for day-to-day work.",
        "x": 0, "z": 5, "width": 11, "depth": 19, "door_side": "n",
        "extra_doors": ["s"],  # front door, straight across the corridor into the YouTube Studio
        "workstations": [
            (f"Desk {r * 4 + c + 1}", "desk", x, z, 0)
            for r, z in enumerate((-3.0, 0.2, 3.4, 6.6))
            for c, x in enumerate((-3.4, -1.6, 1.6, 3.4))
        ] + [
            # board table at (0, -6.4): CEO at the west end, four seats on each long side
            ("CEO Chair", "seat", -3.12, -6.4, -1.5708),
        ] + [(f"Board Seat {i + 1}", "seat", x, -5.78, 0) for i, x in enumerate((-2.25, -0.75, 0.75, 2.25))]
          + [(f"Board Seat {i + 5}", "seat", x, -7.02, 3.14159) for i, x in enumerate((-2.25, -0.75, 0.75, 2.25))],
        "assets": [
            ("board_table", 0, -6.4, 0, 1.0, {}),
            ("plant", -4.8, -8.9, 0, 1.0, {}),
            ("plant", 4.8, -8.9, 0, 1.0, {}),
            ("plant", -4.8, 8.9, 0, 1.0, {}),
            ("lounge", 3.4, 8.7, 0, 1.0, {}),
            ("wall_screen", -3.2, -9.38, 0, 1.0, {"width": 3.0, "pattern": "bars"}),
            ("wall_screen", 3.2, -9.38, 0, 1.0, {"width": 3.0, "pattern": "radar"}),
        ],
    },
    {
        "slug": "vault", "name": "Vault", "color": "#8b5cff", "accent_color": "#c3a6ff",
        "purpose": "Secure storage for credentials, finances, contracts and the HQ's most "
                   "valuable data. Access is audited.",
        "x": 11.5, "z": 10, "width": 10, "depth": 9, "door_side": "w",
        "workstations": [("Custodian 1", "desk", -2.4, 2.8, 0), ("Custodian 2", "desk", 0.4, 2.8, 0),
                         ("Audit", "desk", 3.4, 2.6, H)],
        "assets": [
            ("vault_door", 0.8, -4.25, 0, 1.0, {}),
            ("data_cubes", 3.8, -1.6, 0, 1.0, {}),
            ("data_cubes", -3.8, -3.0, 0, 1.0, {}),
            ("laser_grid", 0.8, -1.6, 0, 1.0, {}),
        ],
    },
    {
        "slug": "calendar", "name": "Calendar", "color": "#22d3ee", "accent_color": "#facc15",
        "purpose": "The HQ's planning room: every scheduled post across our channels, plus the daily "
                   "routine of meetings, work shifts and production runs.",
        "x": 23, "z": 10, "width": 10, "depth": 9, "door_side": "s",
        "workstations": [("Planner Desk", "desk", -2.6, 2.2, 0), ("Schedule Desk", "desk", 0.4, 2.2, 0)],
        "assets": [
            ("calendar_wall", 0, -4.38, 0, 1.0, {"width": 5.2}),
            ("clock_rings", 3.4, 1.2, 0, 0.8, {}),
            ("plant", -4.5, -3.8, 0, 1.0, {}),
            ("plant", 4.5, 3.8, 0, 1.0, {}),
        ],
    },
    {
        "slug": "youtube-studio", "name": "YouTube Studio", "color": "#ff1f3d", "accent_color": "#ffffff",
        "purpose": "Video production for the YouTube channel: scripting, filming, editing, "
                   "thumbnails, uploads and channel analytics.",
        "x": 0, "z": 20, "width": 11, "depth": 9, "door_side": "n",
        "workstations": [("Host Desk", "host", -3.0, 0.3, -H), ("Edit Bay 1", "edit", 1.5, 2.9, 0),
                         ("Edit Bay 2", "edit", 3.9, 2.9, 0), ("Thumbnail Desk", "edit", 4.1, 0.0, H)],
        "assets": [
            ("filming_set", -4.75, 0.3, H, 1.0, {}),
            # camera, ring light and softboxes are aimed at the host seat (-3.8, 0.3)
            ("camera_rig", 0.3, 0.3, H, 1.0, {}),
            ("ring_light", -0.1, -1.2, H + 0.39, 1.0, {}),
            ("softbox", -1.7, -2.8, 2.55, 1.0, {}),
            ("softbox", -1.7, 3.3, 0.61, 1.0, {}),
            ("podcast_table", 2.4, -2.2, 0, 1.0, {}),
            ("channel_wall", -3.15, -4.36, 0, 1.0, {"width": 4.1}),  # live channel cards
            ("play_awards", 3.3, -4.4, 0, 1.0, {}),
            ("plant", 5.0, -4.0, 0, 1.0, {}),
        ],
    },
    {
        "slug": "memory-vault", "name": "Memory Vault", "color": "#f5c542", "accent_color": "#7cf9ff",
        "purpose": "Long-term memory of the HQ. The Memory Keeper captures meetings, decisions, completed "
                   "work and team changes, plus anything you ask it to remember.",
        "x": 0, "z": -20, "width": 11, "depth": 9, "door_side": "s",
        "workstations": [("Memory Keeper Desk", "desk", -2.4, 2.4, 0), ("Archive Console", "console", 2.6, 2.2, 0)],
        "assets": [
            ("memory_core", 0, -0.9, 0, 1.0, {}),
            ("memory_wall", 0, -4.36, 0, 1.0, {"width": 5.0}),
            ("archive_shelves", -4.55, -2.2, H, 1.0, {}),
            ("archive_shelves", -4.55, 0.6, H, 1.0, {}),
            ("archive_shelves", 4.55, -2.2, -H, 1.0, {}),
            ("archive_shelves", 4.55, 0.6, -H, 1.0, {}),
        ],
    },
    {
        "slug": "youtube-creation", "name": "YouTube Creation", "color": "#ff6b3d", "accent_color": "#ffd84d",
        "purpose": "Pre-production for YouTube: ideas, research, scripts, storyboards and thumbnail designs.",
        "x": -11.5, "z": 20, "width": 10, "depth": 9, "door_side": "n",
        "workstations": [("Script Desk 1", "desk", -2.6, 0.4, 0), ("Script Desk 2", "desk", 0.2, 0.4, 0),
                         ("Thumbnail Design", "edit", -2.4, 3.0, 0), ("Research", "desk", 3.6, 0.6, H)],
        "assets": [
            ("idea_board", -2.9, -4.38, 0, 1.0, {"width": 3.6}),
            ("wall_screen", 2.9, -4.38, 0, 1.0, {"width": 2.6, "pattern": "thumbs"}),
            ("lounge", 2.4, 3.3, 0, 1.0, {}),
            ("plant", -4.5, -3.8, 0, 1.0, {}),
            ("plant", 4.5, -3.8, 0, 1.0, {}),
        ],
    },
    {
        "slug": "youtube-publisher", "name": "YouTube Publisher", "color": "#ff2e63", "accent_color": "#ffffff",
        "purpose": "Getting videos out: uploads, titles, descriptions, SEO, scheduling and post-launch analytics.",
        "x": 11.5, "z": 20, "width": 10, "depth": 9, "door_side": "n",
        "workstations": [("Upload Desk", "edit", -2.4, 1.0, 0), ("SEO Desk", "desk", 0.6, 1.0, 0),
                         ("Scheduler", "desk", -2.4, 3.4, 0), ("Analytics", "edit", 3.6, 0.6, H)],
        "assets": [
            ("schedule_board", -2.9, -4.38, 0, 1.0, {"width": 3.6}),
            ("wall_screen", 2.9, -4.38, 0, 1.0, {"width": 2.6, "pattern": "analytics"}),
            ("upload_tower", 3.4, -2.2, 0, 1.0, {}),
            ("plant", 4.5, 3.8, 0, 1.0, {}),
        ],
    },
    {
        "slug": "animation-studio", "name": "3D Animation Studio", "color": "#7c5cff", "accent_color": "#ff7ad9",
        "purpose": "3D production for Story Me Bro: characters, scenes, motion capture, animation and rendering.",
        "x": 23, "z": 20, "width": 10, "depth": 9, "door_side": "n",
        "workstations": [("Director Desk", "desk", 2.0, 1.4, 0), ("Animation Desk 1", "edit", -3.0, 3.3, 0),
                         ("Animation Desk 2", "edit", -0.2, 3.3, 0)],
        "assets": [
            ("mocap_stage", -1.7, 0.6, 0, 1.0, {}),
            ("holo_turntable", 2.0, -1.7, 0, 1.0, {}),
            ("wall_screen", -2.9, -4.38, 0, 1.0, {"width": 3.0, "pattern": "storyboard"}),
            ("wall_screen", 2.9, -4.38, 0, 1.0, {"width": 2.6, "pattern": "edit"}),
            ("server_rack", 4.3, 0.6, -H, 1.0, {}),
            ("server_rack", 4.3, 1.8, -H, 1.0, {}),
            ("server_rack", 4.3, 3.0, -H, 1.0, {}),
        ],
    },
    {
        "slug": "discord", "name": "Discord", "color": "#5865f2", "accent_color": "#57f287",
        "purpose": "Our Discord community: server, channels, events, announcements, moderation and fan feedback.",
        "x": -23, "z": 20, "width": 10, "depth": 9, "door_side": "n",
        "workstations": [("Community Desk", "desk", -2.6, 0.8, 0), ("Moderator Desk", "desk", 0.4, 0.8, 0),
                         ("Events Desk", "edit", -2.6, 3.4, 0)],
        "assets": [
            ("wall_screen", -2.8, -4.38, 0, 1.0, {"width": 3.2, "pattern": "code"}),
            ("neon_note", 2.6, -4.38, 0, 1.0, {"text": "#general"}),
            ("lounge", 2.6, 3.4, 0, 1.0, {}),
            ("plant", 4.4, -3.4, 0, 1.0, {}),
        ],
    },
    {
        "slug": "tiktok-studio", "name": "TikTok Studio", "color": "#25f4ee", "accent_color": "#fe2c55",
        "purpose": "Short-form filming: vertical videos, trends, dances and live streams.",
        "x": 0, "y": -1.8, "z": 39, "width": 11, "depth": 9, "door_side": "n",
        # the creator stands on the dance floor at (-1.6, 0.6) facing the phone rig
        "workstations": [("Creator Spot", "spot", -1.6, -0.18, 0), ("Edit Bay", "edit", 3.4, 3.2, 0)],
        "assets": [
            ("dance_floor", -1.6, 0.6, 0, 1.0, {}),
            ("ring_light", -1.6, -2.4, 3.14159, 1.0, {}),  # lights aimed at the creator spot
            ("softbox", -4.2, -2.6, -2.46, 1.0, {}),
            ("softbox", 1.2, -2.8, 2.45, 1.0, {}),
            ("neon_note", -1.6, -4.38, 0, 1.0, {}),
            ("phone_wall", 3.4, -4.38, 0, 1.0, {"width": 2.8}),
        ],
    },
    {
        "slug": "tiktok-posting", "name": "TikTok Posting", "color": "#fe2c55", "accent_color": "#25f4ee",
        "purpose": "Captions, hashtags, trend research and scheduling posts across TikTok accounts.",
        "x": -11.5, "y": -1.8, "z": 39, "width": 10, "depth": 9, "door_side": "n",
        "workstations": [("Caption Desk", "desk", -2.6, 0.6, 0), ("Posting Desk", "edit", 0.4, 0.6, 0),
                         ("Trends", "desk", -2.6, 3.2, 0)],
        "assets": [
            ("tiktok_wall", -2.4, -4.36, 0, 1.0, {"width": 3.9}),  # live account cards
            ("schedule_board", 3.0, -4.38, 0, 1.0, {"width": 2.6}),
            ("lounge", 2.6, 3.4, 0, 1.0, {}),
        ],
    },
    {
        "slug": "tiktok-games", "name": "TikTok Games", "color": "#b44dff", "accent_color": "#25f4ee",
        "purpose": "Gaming content: playing, streaming and clipping game footage for TikTok.",
        "x": 11.5, "y": -1.8, "z": 39, "width": 10, "depth": 9, "door_side": "n",
        "workstations": [("Gaming Rig 1", "gaming", -2.8, 1.0, 0), ("Gaming Rig 2", "gaming", 0.2, 1.0, 0),
                         ("Stream Desk", "gaming", -2.8, 3.4, 0)],
        "assets": [
            ("big_tv", 1.8, -4.38, 0, 1.0, {}),
            ("lounge", 1.8, -2.4, 0, 1.0, {}),  # couch facing the TV
            ("arcade_cabinet", -4.2, -3.6, 0, 1.0, {}),
            ("arcade_cabinet", -3.0, -3.6, 0, 1.0, {}),
            ("neon_note", -3.6, -4.38, 0, 0.8, {"text": "GG"}),
        ],
    },
    # ---- Roblox floor (one level below TikTok)
    {
        "slug": "roblox-studio", "name": "Roblox Studio", "color": "#00a2ff", "accent_color": "#00e676",
        "purpose": "Building our Roblox games: worlds, Luau scripting, UI and game design.",
        "x": 0, "y": -3.6, "z": 55, "width": 11, "depth": 9, "door_side": "n",
        "workstations": [("Lead Builder", "desk", -3.4, 0.4, 0), ("Scripter", "desk", -1.4, 0.4, 0),
                         ("World Designer", "edit", 2.6, 0.4, 0), ("UI Designer", "desk", -3.4, 3.0, 0)],
        "assets": [
            ("voxel_build", 2.2, 3.2, 0, 1.0, {}),
            ("wall_screen", 3.4, -4.38, 0, 1.0, {"width": 2.8, "pattern": "code"}),
            ("neon_note", -3.4, -4.38, 0, 0.9, {"text": "BUILD"}),
            ("plant", 5.0, 3.9, 0, 1.0, {}),
        ],
    },
    {
        "slug": "roblox-game-lab", "name": "Roblox Game Lab", "color": "#00e676", "accent_color": "#00a2ff",
        "purpose": "Playtesting, bug hunting, player analytics and live events for our Roblox games.",
        "x": -11.5, "y": -3.6, "z": 55, "width": 10, "depth": 9, "door_side": "n",
        "workstations": [("Playtest Rig 1", "gaming", -2.8, 1.0, 0), ("Playtest Rig 2", "gaming", 0.2, 1.0, 0),
                         ("Analytics Desk", "desk", -2.8, 3.4, 0)],
        "assets": [
            ("obby_course", 2.4, 2.4, -0.6, 1.0, {}),
            ("big_tv", -2.4, -4.38, 0, 1.0, {}),
            ("neon_note", 3.0, -4.38, 0, 0.9, {"text": "OBBY"}),
        ],
    },
    {
        "slug": "roblox-marketplace", "name": "Roblox Marketplace", "color": "#ffd400", "accent_color": "#00e676",
        "purpose": "Making money on Roblox: game passes, developer products, UGC items, Robux and DevEx payouts.",
        "x": 11.5, "y": -3.6, "z": 55, "width": 10, "depth": 9, "door_side": "n",
        "workstations": [("Monetisation Desk", "desk", -2.6, 0.6, 0), ("UGC Design", "edit", 0.4, 0.6, 0),
                         ("Community Desk", "desk", -2.6, 3.2, 0)],
        "assets": [
            ("block_shop", 2.6, -4.2, 0, 1.0, {}),
            ("schedule_board", -2.6, -4.38, 0, 1.0, {"width": 2.6}),
            ("lounge", 2.6, 3.4, 0, 1.0, {}),
        ],
    },
    # ---- Outreach floor (one level below Roblox)
    {
        "slug": "outreach-hq", "name": "Outreach Manager", "color": "#f97316", "accent_color": "#facc15",
        "purpose": "Runs all outreach: finds the businesses we can help (websites, automations, apps), "
                   "plans campaigns and gets every message approved by the owner before anything is sent.",
        "x": 0, "y": -5.4, "z": 71, "width": 11, "depth": 9, "door_side": "n",
        "workstations": [("Outreach Manager Desk", "desk", -2.4, 1.4, 0), ("Lead Research", "desk", 1.0, 1.4, 0),
                         ("Proposal Desk", "edit", -2.4, 3.6, 0)],
        "assets": [
            ("wall_screen", -3.0, -4.38, 0, 1.0, {"width": 3.2, "pattern": "analytics"}),
            ("schedule_board", 2.9, -4.38, 0, 1.0, {"width": 2.8}),
            ("neon_note", 0.0, -4.38, 0, 0.8, {"text": "OUTREACH"}),
            ("lounge", 3.2, 3.6, 0, 1.0, {}),
            ("plant", -4.9, -3.8, 0, 1.0, {}),
        ],
    },
    {
        "slug": "gmail-outreach", "name": "Gmail Outreach", "color": "#ea4335", "accent_color": "#4285f4",
        "purpose": "Email outreach from livehqfield@gmail.com: owner-approved, POPIA-compliant messages to "
                   "businesses (one opt-in request each, always with an opt-out), replies and follow-ups.",
        "x": -11.5, "y": -5.4, "z": 71, "width": 10, "depth": 9, "door_side": "n",
        "workstations": [("Email Writer", "desk", -2.6, 0.8, 0), ("Inbox Desk", "edit", 0.4, 0.8, 0),
                         ("Follow-up Desk", "desk", -2.6, 3.4, 0)],
        "assets": [
            ("wall_screen", -2.2, -4.38, 0, 1.0, {"width": 3.6, "pattern": "inbox"}),
            ("neon_note", 2.9, -4.38, 0, 0.9, {"text": "INBOX"}),
            ("wall_screen", 4.88, 1.2, -1.5708, 1.0, {"width": 2.4, "pattern": "inbox"}),
            ("plant", 4.4, 3.8, 0, 1.0, {}),
        ],
    },
    {
        "slug": "web-studio", "name": "Web Studio", "color": "#2ee59d", "accent_color": "#22d3ee",
        "purpose": "Builds websites, WhatsApp booking/quote tools and small automations and apps for South African "
                   "businesses (no audience needed). Portfolio at /studio/. Works with the Outreach team.",
        "x": 11.5, "y": -5.4, "z": 71, "width": 10, "depth": 9, "door_side": "n",
        "workstations": [("Web Designer", "edit", -2.6, 0.8, 0), ("Automation Builder", "desk", 0.6, 0.8, 0),
                         ("App Builder", "desk", -2.6, 3.4, 0)],
        "assets": [
            ("wall_screen", -2.2, -4.38, 0, 1.0, {"width": 3.6, "pattern": "edit"}),
            ("neon_note", 2.9, -4.38, 0, 0.9, {"text": "WEB STUDIO"}),
            ("wall_screen", 4.88, 1.2, -1.5708, 1.0, {"width": 2.4, "pattern": "analytics"}),
            ("plant", 4.4, 3.8, 0, 1.0, {}),
        ],
    },
]


# Assets removed from the floor plan after it shipped (room slug, asset kind).
RETIRED_ASSETS = [("open-office", "entrance"), ("youtube-studio", "wall_screen"), ("tiktok-posting", "phone_wall"), ("open-office", "holo_globe")]


def _build_room(spec: dict, order: int) -> Room:
    room = Room(
        slug=spec["slug"], name=spec["name"], purpose=spec["purpose"], color=spec["color"],
        accent_color=spec["accent_color"], x=spec["x"], y=spec.get("y", 0.0), z=spec["z"], width=spec["width"],
        depth=spec["depth"], door_side=spec["door_side"], extra_doors=list(spec.get("extra_doors", [])),
        sort_order=order,
    )
    room.workstations = [
        Workstation(label=label, kind=kind, x=x, z=z, rotation=rot)
        for label, kind, x, z, rot in spec["workstations"]
    ]
    room.assets = [
        RoomAsset(kind=kind, x=x, z=z, rotation=rot, scale=scale, props=props)
        for kind, x, z, rot, scale, props in spec["assets"]
    ]
    return room


def seed_layout(db: Session) -> bool:
    """Bring the building up to date with LAYOUT. Returns True if anything changed.

    Rooms are matched by slug: missing rooms are added (existing rooms, their seats and
    any agents in them are left untouched), doorways are synced, and retired decor is removed.
    """
    existing = {r.slug: r for r in db.scalars(select(Room))}
    changed = False
    for order, spec in enumerate(LAYOUT):
        room = existing.get(spec["slug"])
        if room is None:
            db.add(_build_room(spec, order))
            changed = True
        else:
            for f in ("name", "purpose"):  # names are layout-owned
                if getattr(room, f) != spec[f]:
                    setattr(room, f, spec[f])
                    changed = True
            # seats added to a room after it was created
            labels = {w.label for w in room.workstations}
            for label, kind, x, z, rot in spec["workstations"]:
                if label not in labels:
                    room.workstations.append(Workstation(label=label, kind=kind, x=x, z=z, rotation=rot))
                    changed = True
            if (room.y or 0.0) != spec.get("y", 0.0):
                room.y = spec.get("y", 0.0)  # floor level is layout-owned
                changed = True
            if list(room.extra_doors or []) != list(spec.get("extra_doors", [])):
                room.extra_doors = list(spec.get("extra_doors", []))  # doorways are layout-owned
                changed = True
            # decor kinds added to a room after it was created
            have = {a.kind for a in room.assets}
            retired = {k for s_, k in RETIRED_ASSETS if s_ == room.slug}
            for kind, x, z, rot, scale, props in spec["assets"]:
                if kind not in have and kind not in retired:
                    room.assets.append(RoomAsset(kind=kind, x=x, z=z, rotation=rot, scale=scale, props=props))
                    changed = True
    for slug, kind in RETIRED_ASSETS:
        room = db.scalar(select(Room).where(Room.slug == slug))
        if room is None:
            continue
        for asset in [a for a in room.assets if a.kind == kind]:
            db.delete(asset)
            changed = True
    if changed:
        db.commit()
    return changed
