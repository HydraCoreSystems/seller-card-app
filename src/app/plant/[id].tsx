import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { getFormat } from '../../core/formats';
import { droppedPhotos, photoFields, photosOf } from '../../core/photos';
import { lastSold, priceMemoryLine } from '../../core/records';
import { COST_HINT } from '../../core/profitCopy';
import { parsePrice, toDay } from '../../core/text';
import type { Plant, SaleKind } from '../../core/types';
import { deletePhoto } from '../../lib/photos';
import { newId, useStore } from '../../lib/store';
import { Button, CardText, Choice, Field, H, Note, Screen } from '../../ui/kit';
import { PlantFields, draftPrice, priceText, type PlantDraft } from '../../ui/PlantFields';
import { StampedPhotos } from '../../ui/StampedPhoto';
import { CardImageButton } from '../../ui/CardImageButton';

export default function PlantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const existing = store.plants.find((p) => p.id === id);
  const isNew = !existing;

  const [editing, setEditing] = useState(isNew);
  const [costText, setCostText] = useState(existing?.cost != null ? String(existing.cost) : '');
  const [kind, setKind] = useState<SaleKind>(existing?.kind ?? 'sale');
  const [draft, setDraft] = useState<PlantDraft>({
    name: existing?.name ?? '',
    noid: existing?.noid ?? false,
    priceText: priceText(existing?.price ?? null),
    description: existing?.notes ?? '',
    photoUris: photosOf(existing),
  });

  const canSave = draft.name.trim() !== '' || draft.noid;
  // Empty means no cost entered. A refused amount blocks the save instead of quietly becoming none.
  const badCost = store.pro && costText.trim() !== '' && parsePrice(costText) === null;
  const memory = lastSold(store.records, draft.name, draft.noid);
  const room = store.profile;
  // Lots in a sale keep pointing at the photo, so only remove photos no sale uses.
  const dropPhoto = (uri: string | null) => {
    if (!store.sales.some((s) => s.lots.some((l) => photosOf(l).includes(uri ?? '')))) deletePhoto(uri);
  };

  const save = () => {
    const photos = photoFields(draft.photoUris);
    const plant: Plant = {
      id: existing?.id ?? newId(),
      name: draft.name.trim(),
      noid: draft.noid,
      price: draftPrice(draft),
      // Only Pro sees the field, so a plant saved without it keeps whatever cost it had.
      cost: store.pro ? parsePrice(costText) : (existing?.cost ?? null),
      kind,
      photoUri: photos.photoUri,
      photoUris: photos.photoUris,
      notes: draft.description.trim(),
      sold: existing?.sold ?? false,
      createdAt: existing?.createdAt ?? toDay(new Date()),
    };
    droppedPhotos(existing, photos.photoUris).forEach(dropPhoto);
    store.savePlant(plant);
    if (isNew) router.replace(`/plant/${plant.id}`);
    else setEditing(false);
  };

  if (!editing && existing && store.profile && room) {
    const format = getFormat(room.defaultFormat);
    const card = format.single({
      profile: room,
      sale: { kind: existing.kind },
      lot: {
        number: 1,
        plantId: existing.id,
        name: existing.name,
        noid: existing.noid,
        price: existing.price,
        description: existing.notes,
        photoUri: existing.photoUri,
        photoUris: photosOf(existing),
      },
      claimRules: room.claimRules,
    });
    return (
      <>
        <Stack.Screen options={{ title: 'Card' }} />
        <Screen
          footer={<Button kind="secondary" title="Edit item" onPress={() => setEditing(true)} />}
        >
          <CardText text={card} copyKey="single" />
          <CardImageButton text={card} profile={store.profile} formatId={store.profile.defaultFormat} />
          <StampedPhotos uris={photosOf(existing)} profile={room} />
          <Note>This is a card for posting one item on its own, in the {format.name} format. For several items at once, start a New sale from your item list.</Note>
        </Screen>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: isNew ? 'Add item' : 'Edit item' }} />
      <Screen
        footer={<Button title={isNew ? 'Save and make card' : 'Save'} disabled={!canSave || badCost} onPress={save} />}
      >
        <PlantFields
          draft={draft}
          onChange={setDraft}
          priceLabel={kind === 'auction' ? 'Opening price' : 'Price'}
          descriptionLabel="Notes"
          memory={memory ? priceMemoryLine(memory) : null}
        />
        {store.pro ? <Field label="What it cost you" value={costText} onChangeText={setCostText} placeholder="4" keyboardType="decimal-pad" hint={COST_HINT} /> : null}
        {badCost ? <Note tone="warn">That cost isn’t an amount the app can read, so nothing is saved yet. Type it like 12.50, or leave it empty.</Note> : null}
        <Choice<SaleKind>
          label="Sell it as"
          value={kind}
          options={[
            { value: 'sale', label: 'Set price' },
            { value: 'auction', label: 'Auction' },
          ]}
          onChange={setKind}
        />
        {existing ? (
          <>
            <H>More</H>
            <Button
              kind="secondary"
              title={existing.sold ? 'Mark as not sold' : 'Mark as sold'}
              onPress={() => {
                store.savePlant({ ...existing, sold: !existing.sold });
                router.back();
              }}
              style={{ marginBottom: 10 }}
            />
            <Button
              kind="danger"
              title="Remove item"
              onPress={() => {
                photosOf(existing).forEach(dropPhoto);
                store.deletePlant(existing.id);
                router.back();
              }}
            />
          </>
        ) : null}
      </Screen>
    </>
  );
}
