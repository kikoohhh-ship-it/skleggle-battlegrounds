import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import OpenAI from 'npm:openai@6.45.0';

// Fixed, bounded prompt catalog — the caller only names a hero id.
const PROMPTS = {
  camo:
    "8-bit pixel art character sprite, single standalone full-body figure centered: an original chameleon cowboy, mottled green and brown camouflaged reptilian skin, large turreted eyes, curling striped tail, wide-brimmed tan cowboy hat, dusty poncho and gun belt, revolver in holster, lit cigarette in the corner of his mouth with a small curl of smoke, relaxed gunslinger stance. Chunky large pixels, limited flat palette, crisp dark outline, front facing, no ground, no shadow, no text, transparent background.",
  ian:
    "8-bit pixel art character sprite, single standalone full-body figure centered: an original bare-handed Viking brawler with long spiky golden-blonde hair sparking with electric blue lightning, fur and leather Viking armor, studded bracers, no shield and no weapon, crackling electrical energy around both fists raised in a confident heroic stance. Chunky large pixels, limited flat palette, crisp dark outline, front facing, no ground, no shadow, no held objects, no text, transparent background.",
  telly:
    "8-bit pixel art character sprite, single standalone full-body figure centered: an original stealthy assassin with dark brown skin, black hooded outfit with cloth wraps, gripping glowing blue-hued throwing knives, faint blue teleportation energy wisps swirling around him, agile crouched stance. Chunky large pixels, limited flat palette, crisp dark outline, front facing, no ground, no shadow, no text, transparent background.",
  c137:
    "8-bit pixel art character sprite, single standalone full-body figure centered: an original very skinny lanky humanoid robot, thin spindly limbs, narrow exposed ribbed torso and piston joints, small slim head with a single glowing red optic, scratched gray and steel-blue metal, short cloth cape, holding a slim blaster pistol. Chunky large pixels, limited flat metallic palette, crisp dark outline, front facing, no ground, no shadow, no text, transparent background.",
  crazy_eyes:
    "8-bit pixel art character sprite, single standalone full-body figure centered: an original crazed rabid panda standing upright on two legs, black and white fur with ragged messy patches, glowing blood-red eyes, jagged wild toothy grin, drool, hunched aggressive stance. Chunky large pixels, limited flat palette, crisp dark outline, front facing, no ground, no shadow, no text, transparent background.",
  apollo:
    "8-bit pixel art character sprite, single standalone full-body figure centered: an original medieval gladiator mixed-martial-arts fighter, muscular bare chest with leather harness strap, one studded shoulder pauldron, armored gauntlets and greaves, short dark hair, fists raised in a fighting stance. Chunky large pixels, limited flat earthy palette, crisp dark outline, front facing, no ground, no shadow, no text, transparent background.",
  architect:
    "8-bit pixel art character sprite, single standalone full-body figure centered: an original medieval fantasy construction engineer, sturdy workman in a dusty blue-grey tunic with rolled sleeves, brown leather tool harness and belt hung with hammer, chisels and a coiled rope, knee-high leather boots, wearing a bright yellow construction hard hat, oiled cloth goggles pushed up on the hat, gripped in one hand a chunky hand-cranked dwarven nail gun with a wooden stock and iron barrel, rolled parchment blueprints tucked under the other arm, confident workman stance. Chunky large pixels, limited flat palette, crisp dark outline, front facing, no ground, no shadow, no text, transparent background.",
  attack_dog:
    "8-bit pixel art creature sprite, single standalone full-body animal centered: a snarling muscular war hound in three-quarter side view, standing alert with bared teeth, brown and tan fur, dark muzzle, spiked iron collar, small scar across one shoulder, short curled tail. Chunky large pixels, limited flat palette, crisp dark outline, no ground, no shadow, no scenery, no text, transparent background.",
  irina_elephant:
    "8-bit pixel art sprite, single standalone mount-and-rider unit centered: a grey war elephant in three-quarter side view with large tusks, red and gold battle barding, saddle blanket and saddle, ridden by a small fearless jungle huntress who exactly matches the reference character art — same face, same skin tone, same hair colour and style, same clothing and armour colours, same bow, simply scaled down as an elephant rider. Chunky large pixels, limited flat palette, crisp dark outline, no ground, no shadow, no scenery, no text, transparent background."
};

// a rider must look like the hero she represents — the reference keeps her on model
const REFERENCES = {
  irina_elephant: ["https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/dc19f74eb_generated_73524a99.png"]
};

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const { heroId } = await req.json().catch(() => ({}));
    const prompt = PROMPTS[heroId];
    if (!prompt) return Response.json({ error: 'Unknown hero' }, { status: 400 });

    const { baseURL, token, headers } = base44.asServiceRole.aiGateway.connection();
    const client = new OpenAI({ baseURL, apiKey: token, defaultHeaders: headers, maxRetries: 0 });

    const { data } = await client.images.generate({
      model: 'gpt_image_2_5_sunburst',
      prompt,
      n: 1,
      response_format: 'url',
      aspect_ratio: '1:1',
      resolution: '1K',
      quality: 'high',
      output_format: 'png',
      background: 'transparent',
      reference_image_urls: REFERENCES[heroId]
    });

    const url = data?.[0]?.url;
    if (!url) return Response.json({ error: 'No image returned' }, { status: 502 });
    return Response.json({ heroId, url });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}